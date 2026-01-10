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
const copyPrettyButton = document.getElementById('copyPrettyButton');
const copyRichTextButton = document.getElementById('copyRichTextButton');
const downloadButton = document.getElementById('downloadButton');
const downloadPrettyButton = document.getElementById('downloadPrettyButton');
const downloadRichTextButton = document.getElementById('downloadRichTextButton');
const normalizeImageHeightCheckbox = document.getElementById('normalizeImageHeight');
const previewPrettyModeCheckbox = document.getElementById('previewPrettyMode');
const errorSection = document.getElementById('errorSection');
const errorMessage = document.getElementById('errorMessage');

// 监听开关变化
if (normalizeImageHeightCheckbox) {
    normalizeImageHeightCheckbox.addEventListener('change', () => {
        if (currentExperts.length > 0) {
            updateGeneratedHTML();
            displayResults();
        }
    });
}

if (previewPrettyModeCheckbox) {
    previewPrettyModeCheckbox.addEventListener('change', () => {
        if (currentExperts.length > 0) {
            displayResults();
        }
    });
}

let currentFile = null;
let generatedHTML = '';
let currentExperts = [];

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

// 复制基础版HTML按钮
if (copyButton) {
    copyButton.addEventListener('click', async () => {
        if (generatedHTML) {
            try {
                await navigator.clipboard.writeText(generatedHTML);
                copyButton.textContent = '已复制！';
                copyButton.classList.add('copied');
                setTimeout(() => {
                    copyButton.textContent = '复制公众号兼容HTML';
                    copyButton.classList.remove('copied');
                }, 2000);
            } catch (err) {
                showError('复制失败，请手动复制内容');
            }
        }
    });
}

// 复制美观版HTML按钮（预览用，使用inline style）
if (copyPrettyButton) {
    copyPrettyButton.addEventListener('click', async () => {
        if (currentExperts.length > 0) {
            try {
                const options = {
                    normalizeImageHeight: normalizeImageHeightCheckbox ? normalizeImageHeightCheckbox.checked : false,
                    imageHeightPx: 180
                };
                const prettyHTML = renderPreview(currentExperts, options);
                await navigator.clipboard.writeText(prettyHTML);
                copyPrettyButton.textContent = '已复制！';
                copyPrettyButton.classList.add('copied');
                setTimeout(() => {
                    copyPrettyButton.textContent = '复制美观版HTML';
                    copyPrettyButton.classList.remove('copied');
                }, 2000);
            } catch (err) {
                showError('复制失败，请手动复制内容');
            }
        }
    });
}

// 复制为富文本按钮（可直接粘贴到微信编辑器）
if (copyRichTextButton) {
    copyRichTextButton.addEventListener('click', async () => {
        if (generatedHTML) {
            try {
                // 创建临时div来包含HTML内容
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = generatedHTML;
                tempDiv.style.position = 'fixed';
                tempDiv.style.left = '-9999px';
                tempDiv.style.top = '0';
                document.body.appendChild(tempDiv);
                
                // 选择所有内容
                const range = document.createRange();
                range.selectNodeContents(tempDiv);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
                
                // 尝试使用Clipboard API复制富文本（公众号兼容版）
                try {
                    // 使用新的Clipboard API复制HTML格式（公众号兼容）
                    const htmlBlob = new Blob([generatedHTML], { type: 'text/html' });
                    const plainTextBlob = new Blob([getPlainText(generatedHTML)], { type: 'text/plain' });
                    
                    const clipboardItem = new ClipboardItem({
                        'text/html': htmlBlob,
                        'text/plain': plainTextBlob
                    });
                    
                    await navigator.clipboard.write([clipboardItem]);
                } catch (e) {
                    // 如果新API不支持，使用传统方法
                    const success = document.execCommand('copy');
                    if (!success) {
                        throw new Error('execCommand failed');
                    }
                }
                
                // 清理
                selection.removeAllRanges();
                document.body.removeChild(tempDiv);
                
                copyRichTextButton.textContent = '已复制！';
                copyRichTextButton.classList.add('copied');
                setTimeout(() => {
                    copyRichTextButton.textContent = '复制为富文本';
                    copyRichTextButton.classList.remove('copied');
                }, 2000);
            } catch (err) {
                console.error('复制富文本失败:', err);
                showError('复制富文本失败，请尝试"复制安全版HTML"按钮');
            }
        }
    });
}

// 从HTML中提取纯文本（用于备选的纯文本格式）
function getPlainText(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || '';
}

// 下载基础版HTML按钮（公众号兼容版）
if (downloadButton) {
    downloadButton.addEventListener('click', () => {
        if (generatedHTML) {
            // 创建完整的HTML文档（公众号兼容，无style标签）
            const fullHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>专家信息 - 公众号兼容版</title>
</head>
<body>
${generatedHTML}
</body>
</html>`;
            const blob = new Blob([fullHTML], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '专家信息-公众号兼容版.html';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            downloadButton.textContent = '已下载！';
            setTimeout(() => {
                downloadButton.textContent = '下载公众号兼容HTML';
            }, 2000);
        }
    });
}

// 下载美观版HTML按钮
if (downloadPrettyButton) {
    downloadPrettyButton.addEventListener('click', () => {
        if (currentExperts.length > 0) {
            const options = {
                normalizeImageHeight: normalizeImageHeightCheckbox ? normalizeImageHeightCheckbox.checked : false,
                imageHeightPx: 180
            };
            const prettyHTML = renderPreview(currentExperts, options);
            
            // 创建完整的HTML文档（预览用，包含body样式）
            const fullHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>专家信息 - 美观版</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans GB', sans-serif; max-width: 1200px; margin: 0 auto; padding: 40px 20px; background: #f5f5f5; line-height: 1.8; color: #333;">
${prettyHTML}
</body>
</html>`;
            
            const blob = new Blob([fullHTML], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '专家信息-美观版.html';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            downloadPrettyButton.textContent = '已下载！';
            setTimeout(() => {
                downloadPrettyButton.textContent = '下载美观版HTML';
            }, 2000);
        }
    });
}

// 下载富文本按钮（公众号兼容版，可直接在浏览器查看）
if (downloadRichTextButton) {
    downloadRichTextButton.addEventListener('click', () => {
        if (generatedHTML) {
            // 创建完整的HTML文档（公众号兼容，使用inline style让浏览器能正常显示）
            const fullHTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>专家信息 - 公众号兼容版</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', 'PingFang SC', 'Hiragino Sans GB', sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; line-height: 1.8; color: #333;">
${generatedHTML}
</body>
</html>`;
            
            const blob = new Blob([fullHTML], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = '专家信息-公众号兼容版.html';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            downloadRichTextButton.textContent = '已下载！';
            setTimeout(() => {
                downloadRichTextButton.textContent = '下载富文本';
            }, 2000);
        }
    });
}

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
    currentExperts = [];
    fileInput.value = '';
    fileInfo.style.display = 'none';
    processSection.style.display = 'none';
    resultSection.style.display = 'none';
    errorSection.style.display = 'none';
    generatedHTML = '';
    normalizeImageHeightCheckbox.checked = false;
    previewPrettyModeCheckbox.checked = true;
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
            collaborations: findColumnIndex(headers, ['过往合作情况', '合作情况', 'collaborations']),
            suggestions: findColumnIndex(headers, ['合作建议', '建议', '标签', 'suggestions', '合作建议/标签'])
        };

        // 验证必要的列
        if (columnMap.name === -1) {
            throw new Error('未找到"专家姓名"列，请检查Excel文件格式');
        }

        updateProgress(60, '正在提取图片...');

        // 提取图片映射（行号 -> 图片数据）
        // 先尝试从原始文件通过JSZip提取（更可靠），如果失败则使用ExcelJS API
        let imageMap = await extractImagesFromZip(file, worksheet);
        if (!imageMap || Object.keys(imageMap).length === 0) {
            console.log('JSZip方法未找到图片，尝试使用ExcelJS API...');
            imageMap = await extractImages(workbook, worksheet);
        }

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
                suggestions: getCellValue(row, columnMap.suggestions) || '',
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

        // 存储专家数据
        currentExperts = experts;
        
        // 生成HTML（默认安全版，用于复制）
        updateGeneratedHTML();

        updateProgress(100, '处理完成！');

        // 显示结果
        setTimeout(() => {
            displayResults();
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

// 从Excel ZIP文件中提取图片（使用JSZip）
async function extractImagesFromZip(file, worksheet) {
    const imageMap = {};
    
    try {
        console.log('尝试使用JSZip方法提取图片...');
        
        if (typeof JSZip === 'undefined') {
            console.warn('JSZip未加载，跳过ZIP方法');
            return null;
        }
        
        // 读取文件为ArrayBuffer
        const arrayBuffer = await file.arrayBuffer();
        const zip = await JSZip.loadAsync(arrayBuffer);
        
        // Excel中的图片存储在 xl/media/ 目录下
        const mediaFolder = zip.folder('xl/media');
        if (!mediaFolder) {
            console.log('未找到xl/media文件夹');
            return null;
        }
        
        const imageFiles = [];
        mediaFolder.forEach((relativePath, file) => {
            if (file && !file.dir) {
                imageFiles.push({ name: relativePath, file: file });
            }
        });
        
        console.log('找到图片文件:', imageFiles.length, '个');
        
        if (imageFiles.length === 0) {
            return null;
        }
        
        // 读取所有图片文件
        const imagesData = {};
        for (const imgFile of imageFiles) {
            try {
                const imageBlob = await imgFile.file.async('blob');
                const arrayBuffer = await imageBlob.arrayBuffer();
                const base64 = arrayBufferToBase64(arrayBuffer);
                const imageType = detectImageType(arrayBuffer);
                imagesData[imgFile.name] = `data:image/${imageType};base64,${base64}`;
                console.log(`图片文件 ${imgFile.name} 已提取，类型: ${imageType}`);
            } catch (e) {
                console.warn(`提取图片文件 ${imgFile.name} 时出错:`, e);
            }
        }
        
        // 尝试从drawings中获取图片位置信息
        // drawings存储在 xl/drawings/drawing1.xml 等文件中
        const drawingsFolder = zip.folder('xl/drawings');
        if (drawingsFolder) {
            const drawingFiles = [];
            drawingsFolder.forEach((relativePath, file) => {
                if (file && !file.dir && relativePath.endsWith('.xml')) {
                    drawingFiles.push({ name: relativePath, file: file });
                }
            });
            
            console.log('找到drawing文件:', drawingFiles.length, '个');
            
            // 解析drawing XML以获取图片位置
            for (const drawingFile of drawingFiles) {
                try {
                    const xmlText = await drawingFile.file.async('string');
                    const parser = new DOMParser();
                    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
                    
                    // 查找图片引用（xdr:twoCellAnchor中包含图片位置和引用）
                    const anchors = xmlDoc.getElementsByTagName('xdr:twoCellAnchor') || xmlDoc.getElementsByTagName('twoCellAnchor');
                    for (let i = 0; i < anchors.length; i++) {
                        const anchor = anchors[i];
                        // 获取图片位置（from和to单元格）
                        const from = anchor.getElementsByTagName('xdr:from')[0] || anchor.getElementsByTagName('from')[0];
                        const pic = anchor.getElementsByTagName('xdr:pic')[0] || anchor.getElementsByTagName('pic')[0];
                        
                        if (from && pic) {
                            const row = parseInt(from.getElementsByTagName('xdr:row')[0]?.textContent || from.getElementsByTagName('row')[0]?.textContent || '0');
                            // Excel行号从0开始，需要+1（因为我们从第2行开始读取数据）
                            const rowNum = row + 1;
                            
                            // 获取图片引用
                            const blip = pic.getElementsByTagName('a:blip')[0] || pic.getElementsByTagName('blip')[0];
                            if (blip) {
                                const embed = blip.getAttribute('r:embed') || blip.getAttribute('embed');
                                if (embed) {
                                    // 从relationships中获取实际图片文件名
                                    // relationships存储在 xl/drawings/_rels/drawing1.xml.rels
                                    const relsPath = drawingFile.name.replace('.xml', '.xml.rels').replace('xl/drawings/', 'xl/drawings/_rels/');
                                    const relsFile = zip.file(relsPath);
                                    if (relsFile) {
                                        const relsText = await relsFile.async('string');
                                        const relsDoc = parser.parseFromString(relsText, 'text/xml');
                                        const relationships = relsDoc.getElementsByTagName('Relationship');
                                        for (let j = 0; j < relationships.length; j++) {
                                            const rel = relationships[j];
                                            if (rel.getAttribute('Id') === embed) {
                                                const target = rel.getAttribute('Target');
                                                if (target) {
                                                    // target可能是 ../media/image1.png 这样的路径
                                                    const imagePath = target.replace('../', 'xl/');
                                                    if (imagesData[imagePath]) {
                                                        imageMap[rowNum] = imagesData[imagePath];
                                                        console.log(`第${rowNum}行图片已关联，图片路径: ${imagePath}`);
                                                    } else {
                                                        // 尝试直接在media中查找
                                                        const imageName = target.split('/').pop();
                                                        const found = Object.keys(imagesData).find(key => key.endsWith(imageName));
                                                        if (found) {
                                                            imageMap[rowNum] = imagesData[found];
                                                            console.log(`第${rowNum}行图片已关联，图片: ${found}`);
                                                        }
                                                    }
                                                }
                                                break;
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                } catch (e) {
                    console.warn(`解析drawing文件 ${drawingFile.name} 时出错:`, e);
                }
            }
        }
        
        // 如果无法从drawings确定位置，按顺序分配给数据行
        if (Object.keys(imageMap).length === 0 && imageFiles.length > 0) {
            console.log('无法确定图片位置，按顺序分配图片');
            const imageValues = Object.values(imagesData);
            for (let i = 0; i < imageValues.length; i++) {
                // 从第2行开始（第1行是表头）
                imageMap[i + 2] = imageValues[i];
            }
        }
        
        console.log('JSZip方法提取结果:', Object.keys(imageMap).length, '张图片', imageMap);
        return Object.keys(imageMap).length > 0 ? imageMap : null;
        
    } catch (error) {
        console.error('使用JSZip提取图片时出错:', error);
        return null;
    }
}

// 提取图片（使用ExcelJS API）
async function extractImages(workbook, worksheet) {
    const imageMap = {};
    
    try {
        console.log('开始提取图片...');
        console.log('Workbook model:', workbook.model);
        console.log('Worksheet model:', worksheet.model);
        
        // ExcelJS中图片的存储结构：
        // 1. workbook.model.media - 存储所有媒体文件（图片）
        // 2. worksheet.model.images - 存储图片在工作表中的位置信息
        // 3. worksheet.model.drawings - 存储绘图关系
        
        // 方法1: 通过workbook.model.media获取图片数据
        const mediaMap = {};
        if (workbook.model && workbook.model.media && workbook.model.media.length > 0) {
            console.log('找到media:', workbook.model.media.length, '个媒体文件');
            workbook.model.media.forEach((media, index) => {
                try {
                    // media可能是buffer、ArrayBuffer或base64
                    let imageBuffer = null;
                    if (media.buffer) {
                        imageBuffer = media.buffer instanceof ArrayBuffer ? media.buffer : new Uint8Array(media.buffer).buffer;
                    } else if (media instanceof ArrayBuffer) {
                        imageBuffer = media;
                    } else if (media instanceof Uint8Array) {
                        imageBuffer = media.buffer;
                    }
                    
                    if (imageBuffer) {
                        const base64 = arrayBufferToBase64(imageBuffer);
                        const imageType = detectImageType(imageBuffer);
                        // 使用索引+1作为key（因为Excel的rId通常从1开始）
                        mediaMap[index + 1] = `data:image/${imageType};base64,${base64}`;
                        console.log(`媒体文件${index + 1}已提取，类型: ${imageType}，大小: ${imageBuffer.byteLength}字节`);
                    } else {
                        console.warn(`媒体文件${index + 1}没有可用的buffer数据`, media);
                    }
                } catch (e) {
                    console.warn(`提取媒体文件${index + 1}时出错:`, e);
                }
            });
        } else {
            console.log('未找到workbook.model.media');
        }
        
        // 方法2: 通过worksheet.model.images获取图片位置
        if (worksheet.model && worksheet.model.images && worksheet.model.images.length > 0) {
            console.log('找到images:', worksheet.model.images.length, '个图片位置');
            worksheet.model.images.forEach((image, index) => {
                try {
                    // 图片位置信息
                    const range = image.range;
                    if (range) {
                        const tl = range.tl || range.topLeft || {};
                        const br = range.br || range.bottomRight || {};
                        const rowNum = (tl.row !== undefined ? tl.row : 0) + 1; // Excel行号从0开始，+1转为从1开始
                        const colNum = tl.col !== undefined ? tl.col : 0;
                        
                        console.log(`图片${index + 1}: 行${rowNum}, 列${colNum}`, image);
                        
                        // 如果image有buffer，直接使用
                        if (image.buffer || image.image) {
                            const imageBuffer = image.buffer || image.image;
                            const base64 = arrayBufferToBase64(imageBuffer);
                            const imageType = detectImageType(imageBuffer);
                            imageMap[rowNum] = `data:image/${imageType};base64,${base64}`;
                            console.log(`图片${index + 1}已从image对象提取`);
                        }
                        // 如果有imageId、rId、index或其他标识，从mediaMap中查找
                        else if (image.imageId || image.rId || image.index !== undefined) {
                            let mediaId = image.imageId || image.rId || (image.index + 1);
                            // 尝试多种可能的ID格式
                            if (mediaMap[mediaId]) {
                                imageMap[rowNum] = mediaMap[mediaId];
                                console.log(`图片${index + 1}已从mediaMap获取，mediaId: ${mediaId}`);
                            } else if (mediaMap[index + 1]) {
                                // 如果没有明确的ID，尝试使用索引
                                imageMap[rowNum] = mediaMap[index + 1];
                                console.log(`图片${index + 1}已从mediaMap获取，使用索引: ${index + 1}`);
                            } else {
                                console.warn(`图片${index + 1}的mediaId ${mediaId}在mediaMap中不存在，mediaMap keys:`, Object.keys(mediaMap));
                            }
                        }
                    }
                } catch (e) {
                    console.warn(`处理图片${index + 1}时出错:`, e);
                }
            });
        }
        
        // 方法3: 尝试通过worksheet.getImages()方法（如果存在）
        if (typeof worksheet.getImages === 'function') {
            try {
                const images = worksheet.getImages();
                console.log('getImages()返回:', images);
                images.forEach((image, index) => {
                    const range = image.range;
                    if (range && range.tl) {
                        const rowNum = range.tl.row + 1;
                        try {
                            const imageBuffer = image.image || image.buffer;
                            if (imageBuffer) {
                                const base64 = arrayBufferToBase64(imageBuffer);
                                const imageType = detectImageType(imageBuffer);
                                imageMap[rowNum] = `data:image/${imageType};base64,${base64}`;
                                console.log(`通过getImages()提取第${rowNum}行图片`);
                            }
                        } catch (e) {
                            console.warn(`提取第${rowNum}行图片时出错:`, e);
                        }
                    }
                });
            } catch (e) {
                console.warn('调用getImages()时出错:', e);
            }
        }
        
        // 方法4: 通过drawings查找图片位置和媒体ID的对应关系
        if (worksheet.model && worksheet.model.drawings) {
            console.log('找到drawings:', worksheet.model.drawings);
            // drawings中包含图片的位置和媒体文件的关系
            // 具体实现取决于ExcelJS的drawings结构
        }
        
        console.log('图片提取结果:', Object.keys(imageMap).length, '张图片', imageMap);

    } catch (error) {
        console.error('提取图片时遇到问题:', error);
        console.error('错误堆栈:', error.stack);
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

// 更新生成的HTML（公众号兼容版，用于复制）
function updateGeneratedHTML() {
    if (currentExperts.length === 0) {
        return;
    }
    const options = {
        normalizeImageHeight: normalizeImageHeightCheckbox ? normalizeImageHeightCheckbox.checked : false,
        imageHeightPx: 180
    };
    generatedHTML = renderRecordWechat(currentExperts, options);
}

// 渲染单条记录的公众号兼容HTML
function renderRecordWechat(experts, options = {}) {
    if (experts.length === 0) {
        return '<p>未找到专家数据</p>';
    }

    const normalizeHeight = options.normalizeImageHeight || false;
    const imageHeightPx = options.imageHeightPx || 180;
    let html = '';
    
    experts.forEach((expert, index) => {
        // 【专家姓名｜所属机构】-> h2
        html += '<h2>【' + escapeHtml(expert.name);
        if (expert.institution) {
            html += '｜' + escapeHtml(expert.institution);
        }
        html += '】</h2>\n';

        // 【照片】
        html += '<p><strong>【照片】</strong></p>\n';
        if (expert.photo) {
            // 支持 data:image 和 https:// 两种格式
            let imgStyle = '';
            if (normalizeHeight) {
                imgStyle = `height: ${imageHeightPx}px; max-width: 100%; width: auto; object-fit: contain; display: block; margin: 0 auto;`;
            } else {
                imgStyle = 'max-width: 100%; height: auto; display: block; margin: 0 auto;';
            }
            html += '<p><img src="' + expert.photo + '" alt="专家照片" style="' + imgStyle + '"></p>\n';
        } else {
            html += '<p>（此处预留头像位置，后续手动插入图片）</p>\n';
        }

        // 【能力简介】
        html += '<p><strong>【能力简介】</strong></p>\n';
        html += '<p>';
        if (expert.capabilities) {
            html += '<span style="line-height: 1.8;">' + escapeHtml(expert.capabilities) + '</span>';
        } else {
            html += '<span style="line-height: 1.8;">暂无</span>';
        }
        html += '</p>\n';

        // 【过往合作情况】
        html += '<p><strong>【过往合作情况】</strong></p>\n';
        html += '<p>';
        if (expert.collaborations) {
            html += '<span style="line-height: 1.8;">' + escapeHtml(expert.collaborations) + '</span>';
        } else {
            html += '<span style="line-height: 1.8;">暂无</span>';
        }
        html += '</p>\n';

        // 【合作建议/标签】
        if (expert.suggestions) {
            html += '<p><strong>【合作建议 / 标签】</strong></p>\n';
            // 如果建议内容包含多行或列表，尝试解析为ul/li格式
            const suggestions = expert.suggestions.toString().trim();
            if (suggestions.includes('\n') || suggestions.includes('；') || suggestions.includes(';')) {
                // 尝试分割成列表
                const items = suggestions.split(/[\n；;]/).filter(item => item.trim());
                if (items.length > 1) {
                    html += '<ul>\n';
                    items.forEach(item => {
                        const trimmedItem = item.trim();
                        if (trimmedItem) {
                            html += '<li><span style="line-height: 1.8;">' + escapeHtml(trimmedItem) + '</span></li>\n';
                        }
                    });
                    html += '</ul>\n';
                } else {
                    html += '<p><span style="line-height: 1.8;">' + escapeHtml(suggestions) + '</span></p>\n';
                }
            } else {
                html += '<p><span style="line-height: 1.8;">' + escapeHtml(suggestions) + '</span></p>\n';
            }
        }

        // 记录之间用hr分隔（最后一条不加）
        if (index < experts.length - 1) {
            html += '<hr>\n';
        }
    });

    return html;
}

// 渲染预览版HTML（使用inline style，不使用class）
function renderPreview(experts, options = {}) {
    if (experts.length === 0) {
        return '<p>未找到专家数据</p>';
    }

    const normalizeHeight = options.normalizeImageHeight || false;
    const imageHeightPx = options.imageHeightPx || 180;
    let html = '';
    
    experts.forEach((expert, index) => {
        // 卡片容器（使用div + inline style）
        html += '<div style="background: #ffffff; border: 1px solid #e0e0e0; border-radius: 12px; padding: 30px; margin-bottom: 30px; box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);">\n';
        
        // 【专家姓名｜所属机构】-> h2
        html += '<h2 style="color: #667eea; font-size: 1.5em; font-weight: 600; margin: 0 0 25px 0; padding-bottom: 15px; border-bottom: 2px solid #f0f0f0;">【' + escapeHtml(expert.name);
        if (expert.institution) {
            html += '｜' + escapeHtml(expert.institution);
        }
        html += '】</h2>\n';

        // 【照片】
        html += '<div style="margin-bottom: 25px;">\n';
        html += '<p style="color: #333; font-size: 1.05em; font-weight: 600; margin: 0 0 12px 0;"><strong style="color: #667eea;">【照片】</strong></p>\n';
        if (expert.photo) {
            let imgStyle = 'max-width: 100%; border-radius: 8px; margin: 15px 0; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15); display: block;';
            if (normalizeHeight) {
                imgStyle = `height: ${imageHeightPx}px; max-width: 100%; width: auto; object-fit: contain; margin: 15px auto; border-radius: 8px; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15); display: block;`;
            }
            html += '<p><img src="' + expert.photo + '" alt="专家照片" style="' + imgStyle + '"></p>\n';
        } else {
            html += '<div style="background: #f5f5f5; border: 2px dashed #ddd; border-radius: 8px; padding: 40px; text-align: center; color: #999; font-size: 0.95em; margin: 15px 0;">（此处预留头像位置，后续手动插入图片）</div>\n';
        }
        html += '</div>\n';

        // 【能力简介】
        html += '<div style="margin-bottom: 25px;">\n';
        html += '<p style="color: #333; font-size: 1.05em; font-weight: 600; margin: 0 0 12px 0;"><strong style="color: #667eea;">【能力简介】</strong></p>\n';
        html += '<p style="color: #555; line-height: 1.8; margin: 0; padding-left: 15px;">';
        if (expert.capabilities) {
            html += escapeHtml(expert.capabilities);
        } else {
            html += '<span style="color: #999; font-style: italic;">暂无</span>';
        }
        html += '</p>\n';
        html += '</div>\n';

        // 【过往合作情况】
        html += '<div style="margin-bottom: 25px;">\n';
        html += '<p style="color: #333; font-size: 1.05em; font-weight: 600; margin: 0 0 12px 0;"><strong style="color: #667eea;">【过往合作情况】</strong></p>\n';
        html += '<p style="color: #555; line-height: 1.8; margin: 0; padding-left: 15px;">';
        if (expert.collaborations) {
            html += escapeHtml(expert.collaborations);
        } else {
            html += '<span style="color: #999; font-style: italic;">暂无</span>';
        }
        html += '</p>\n';
        html += '</div>\n';

        // 【合作建议/标签】
        if (expert.suggestions) {
            html += '<div style="margin-bottom: 25px;">\n';
            html += '<p style="color: #333; font-size: 1.05em; font-weight: 600; margin: 0 0 12px 0;"><strong style="color: #667eea;">【合作建议 / 标签】</strong></p>\n';
            const suggestions = expert.suggestions.toString().trim();
            if (suggestions.includes('\n') || suggestions.includes('；') || suggestions.includes(';')) {
                const items = suggestions.split(/[\n；;]/).filter(item => item.trim());
                if (items.length > 1) {
                    html += '<ul style="color: #555; line-height: 1.8; margin: 0; padding-left: 35px;">\n';
                    items.forEach(item => {
                        const trimmedItem = item.trim();
                        if (trimmedItem) {
                            html += '<li>' + escapeHtml(trimmedItem) + '</li>\n';
                        }
                    });
                    html += '</ul>\n';
                } else {
                    html += '<p style="color: #555; line-height: 1.8; margin: 0; padding-left: 15px;">' + escapeHtml(suggestions) + '</p>\n';
                }
            } else {
                html += '<p style="color: #555; line-height: 1.8; margin: 0; padding-left: 15px;">' + escapeHtml(suggestions) + '</p>\n';
            }
            html += '</div>\n';
        }

        html += '</div>\n';
        
        // 记录之间用hr分隔（最后一条不加）
        if (index < experts.length - 1) {
            html += '<hr style="border: none; border-top: 2px solid #e8e8e8; margin: 30px 0;">\n';
        }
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
function displayResults() {
    if (currentExperts.length === 0) {
        return;
    }
    
    // 根据预览模式选择显示美观版还是公众号兼容版
    const options = {
        normalizeImageHeight: normalizeImageHeightCheckbox ? normalizeImageHeightCheckbox.checked : false,
        imageHeightPx: 180
    };
    
    const prettyMode = previewPrettyModeCheckbox ? previewPrettyModeCheckbox.checked : false;
    const previewHTML = prettyMode 
        ? renderPreview(currentExperts, options)
        : renderRecordWechat(currentExperts, options);
    
    // 在预览区域显示HTML渲染后的效果
    previewArea.innerHTML = previewHTML;
    
    // 如果预览区域有美观版样式，需要确保CSS类生效
    if (prettyMode) {
        previewArea.classList.add('pretty-mode');
    } else {
        previewArea.classList.remove('pretty-mode');
    }
    
    // 显示结果区域
    resultSection.style.display = 'block';
    
    // 滚动到结果区域
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
