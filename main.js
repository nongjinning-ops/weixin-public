// DOM元素
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const removeFile = document.getElementById('removeFile');
const processSection = document.getElementById('processSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultSection = document.getElementById('resultSection');
const previewArea = document.getElementById('previewArea');
const htmlOutput = document.getElementById('htmlOutput');
const copyButton = document.getElementById('copyButton');
const errorSection = document.getElementById('errorSection');
const errorMessage = document.getElementById('errorMessage');

let currentFile = null;
let generatedHTML = '';

// 文件上传相关事件
uploadArea.addEventListener('click', () => {
    fileInput.click();
});

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

removeFile.addEventListener('click', () => {
    resetUI();
});

// 复制按钮
copyButton.addEventListener('click', async () => {
    if (generatedHTML) {
        try {
            await navigator.clipboard.writeText(generatedHTML);
            copyButton.textContent = '已复制！';
            copyButton.classList.add('copied');
            setTimeout(() => {
                copyButton.textContent = '复制HTML';
                copyButton.classList.remove('copied');
            }, 2000);
        } catch (err) {
            showError('复制失败，请手动复制内容');
        }
    }
});

// 文件处理
function handleFile(file) {
    // 验证文件类型
    if (!file.name.endsWith('.xlsx')) {
        showError('请上传 .xlsx 格式的Excel文件');
        return;
    }

    currentFile = file;
    fileName.textContent = file.name;
    fileInfo.style.display = 'flex';
    errorSection.style.display = 'none';
    resultSection.style.display = 'none';

    // 处理文件
    processExcelFile(file);
}

// 重置UI
function resetUI() {
    currentFile = null;
    fileInput.value = '';
    fileInfo.style.display = 'none';
    processSection.style.display = 'none';
    resultSection.style.display = 'none';
    errorSection.style.display = 'none';
    generatedHTML = '';
}

// 显示错误
function showError(message) {
    errorMessage.textContent = message;
    errorSection.style.display = 'block';
    processSection.style.display = 'none';
    resultSection.style.display = 'none';
    // 滚动到错误区域
    setTimeout(() => {
        errorSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
}

// 更新进度
function updateProgress(percent, text) {
    progressFill.style.width = percent + '%';
    progressText.textContent = text;
}

// 处理Excel文件
async function processExcelFile(file) {
    try {
        processSection.style.display = 'block';
        updateProgress(10, '正在读取Excel文件...');

        // 读取文件为ArrayBuffer
        const arrayBuffer = await file.arrayBuffer();
        updateProgress(30, '正在解析Excel数据...');

        // 使用ExcelJS加载工作簿
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(arrayBuffer);

        // 获取第一个工作表
        const worksheet = workbook.getWorksheet(1);
        if (!worksheet) {
            throw new Error('Excel文件中没有找到工作表');
        }

        updateProgress(50, '正在提取数据...');

        // 获取表头行（假设第一行是表头）
        const headerRow = worksheet.getRow(1);
        const headers = [];
        headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
            headers[colNumber] = cell.value;
        });

        // 查找列索引
        const columnMap = {
            name: findColumnIndex(headers, ['专家姓名', '姓名', 'name']),
            photo: findColumnIndex(headers, ['头像照片', '照片', 'photo', '头像']),
            institution: findColumnIndex(headers, ['所属机构', '机构', 'institution']),
            capabilities: findColumnIndex(headers, ['主要能力', '能力', 'capabilities']),
            collaborations: findColumnIndex(headers, ['过往合作情况', '合作情况', 'collaborations'])
        };

        // 验证必要的列
        if (columnMap.name === -1) {
            throw new Error('未找到"专家姓名"列，请检查Excel文件格式');
        }

        updateProgress(60, '正在提取图片...');

        // 提取图片映射（行号 -> 图片数据）
        const imageMap = await extractImages(workbook, worksheet);

        updateProgress(70, '正在生成HTML...');

        // 处理每一行数据（从第2行开始，跳过表头）
        const experts = [];
        for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
            const row = worksheet.getRow(rowNumber);
            
            // 检查是否有数据
            const expertName = getCellValue(row, columnMap.name);
            if (!expertName || expertName.toString().trim() === '') {
                continue; // 跳过空行
            }

            const expert = {
                name: expertName.toString().trim(),
                institution: getCellValue(row, columnMap.institution) || '',
                capabilities: getCellValue(row, columnMap.capabilities) || '',
                collaborations: getCellValue(row, columnMap.collaborations) || '',
                photo: null
            };

            // 查找对应行的图片
            if (imageMap[rowNumber]) {
                expert.photo = imageMap[rowNumber];
            } else {
                // 如果图片列中有URL或base64字符串，也尝试使用
                const photoCellValue = getCellValue(row, columnMap.photo);
                if (photoCellValue) {
                    const photoStr = photoCellValue.toString().trim();
                    // 检查是否是URL
                    if (photoStr.startsWith('http://') || photoStr.startsWith('https://')) {
                        expert.photo = photoStr;
                    }
                    // 检查是否是base64数据URL
                    else if (photoStr.startsWith('data:image/')) {
                        expert.photo = photoStr;
                    }
                    // 检查是否是base64字符串（不含data:前缀）
                    else if (photoStr.length > 100 && /^[A-Za-z0-9+/=]+$/.test(photoStr)) {
                        expert.photo = `data:image/png;base64,${photoStr}`;
                    }
                }
            }

            experts.push(expert);
        }

        if (experts.length === 0) {
            throw new Error('未找到任何专家数据，请检查Excel文件格式');
        }

        updateProgress(90, '正在生成最终内容...');

        // 生成HTML
        generatedHTML = generateHTML(experts);

        updateProgress(100, '处理完成！');

        // 显示结果
        setTimeout(() => {
            displayResults(generatedHTML);
            processSection.style.display = 'none';
        }, 500);

    } catch (error) {
        console.error('处理Excel文件时出错:', error);
        showError('处理文件时出错: ' + error.message + '。请确保Excel文件格式正确，包含表头和专家数据。');
    }
}

// 查找列索引
function findColumnIndex(headers, possibleNames) {
    for (let i = 1; i < headers.length; i++) {
        const headerValue = headers[i] ? headers[i].toString().trim() : '';
        if (possibleNames.some(name => headerValue.includes(name))) {
            return i;
        }
    }
    return -1;
}

// 获取单元格值
function getCellValue(row, columnIndex) {
    if (columnIndex === -1) return null;
    const cell = row.getCell(columnIndex);
    return cell ? cell.value : null;
}

// 提取图片
async function extractImages(workbook, worksheet) {
    const imageMap = {};
    
    try {
        // ExcelJS中图片的访问方式
        // 方法1: 尝试通过getImages()方法
        if (typeof worksheet.getImages === 'function') {
            const images = worksheet.getImages();
            images.forEach((image) => {
                const range = image.range;
                if (range && range.tl) {
                    const rowNum = range.tl.row + 1; // Excel行号从1开始，+1因为header行
                    try {
                        const imageBuffer = image.image || image.buffer;
                        if (imageBuffer) {
                            // 转换为base64
                            const base64 = arrayBufferToBase64(imageBuffer);
                            const imageType = detectImageType(imageBuffer);
                            imageMap[rowNum] = `data:image/${imageType};base64,${base64}`;
                        }
                    } catch (e) {
                        console.warn(`提取第${rowNum}行图片时出错:`, e);
                    }
                }
            });
        }
        
        // 方法2: 通过worksheet.model.images
        if (worksheet.model && worksheet.model.images && worksheet.model.images.length > 0) {
            worksheet.model.images.forEach((image) => {
                if (image.range) {
                    const tl = image.range.tl || image.range.topLeft;
                    if (tl) {
                        const rowNum = tl.row + 1;
                        try {
                            const imageData = image.image || image.buffer || image.imageBuffer;
                            if (imageData) {
                                const base64 = arrayBufferToBase64(imageData);
                                const imageType = detectImageType(imageData);
                                imageMap[rowNum] = `data:image/${imageType};base64,${base64}`;
                            }
                        } catch (e) {
                            console.warn(`提取第${rowNum}行图片时出错:`, e);
                        }
                    }
                }
            });
        }

        // 方法3: 通过workbook的media属性
        if (workbook.model && workbook.model.media) {
            const media = workbook.model.media;
            // 需要找到图片与行的对应关系
            // 这通常存储在drawings中
            if (worksheet.model && worksheet.model.drawings) {
                worksheet.model.drawings.forEach((drawing) => {
                    // 处理drawing关系
                });
            }
        }

        // 方法4: 如果图片列中存储的是URL或base64字符串
        // 这个会在主处理逻辑中通过getCellValue处理

    } catch (error) {
        console.warn('提取图片时遇到问题:', error);
        // 如果图片提取失败，继续处理其他数据
    }

    return imageMap;
}

// ArrayBuffer转Base64
function arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
}

// 检测图片类型
function detectImageType(buffer) {
    const bytes = new Uint8Array(buffer);
    
    // PNG: 89 50 4E 47
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
        return 'png';
    }
    
    // JPEG: FF D8 FF
    if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
        return 'jpeg';
    }
    
    // GIF: 47 49 46 38
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
        return 'gif';
    }
    
    // 默认返回png
    return 'png';
}

// 生成HTML
function generateHTML(experts) {
    if (experts.length === 0) {
        return '<p>未找到专家数据</p>';
    }

    let html = '';
    
    experts.forEach((expert, index) => {
        // 【专家姓名｜所属机构】
        html += '<p>【' + escapeHtml(expert.name);
        if (expert.institution) {
            html += '｜' + escapeHtml(expert.institution);
        }
        html += '】</p>\n';
        html += '<p><br/></p>\n';

        // 【照片】
        html += '<p>【照片】</p>\n';
        if (expert.photo) {
            html += '<p><img src="' + expert.photo + '" alt="专家照片" style="max-width: 100%;"/></p>\n';
        } else {
            html += '<p>（暂无照片）</p>\n';
        }
        html += '<p><br/></p>\n';

        // 【能力简介】
        html += '<p>【能力简介】</p>\n';
        if (expert.capabilities) {
            html += '<p>' + escapeHtml(expert.capabilities) + '</p>\n';
        } else {
            html += '<p>暂无</p>\n';
        }
        html += '<p><br/></p>\n';

        // 【过往合作情况】
        html += '<p>【过往合作情况】</p>\n';
        if (expert.collaborations) {
            html += '<p>' + escapeHtml(expert.collaborations) + '</p>\n';
        } else {
            html += '<p>暂无</p>\n';
        }
        html += '<p><br/></p>\n';
    });

    return html;
}

// HTML转义
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text.toString();
    return div.innerHTML;
}

// 显示结果
function displayResults(html) {
    generatedHTML = html;
    
    // 在预览区域显示HTML渲染后的效果
    previewArea.innerHTML = html;
    
    // 显示结果区域
    resultSection.style.display = 'block';
    
    // 滚动到结果区域
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
