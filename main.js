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
const copyRichTextButton = document.getElementById('copyRichTextButton');
const copyHtmlButton = document.getElementById('copyHtmlButton');
const downloadButton = document.getElementById('downloadButton');
const normalizeImageHeightCheckbox = document.getElementById('normalizeImageHeight');
const errorSection = document.getElementById('errorSection');
const errorMessage = document.getElementById('errorMessage');

// 全局状态
let currentFile = null;
let generatedHTML = '';
let currentExperts = [];

// 监听统一图片高度开关变化
if (normalizeImageHeightCheckbox) {
    normalizeImageHeightCheckbox.addEventListener('change', () => {
        if (currentExperts.length > 0) {
            updateGeneratedHTML();
            displayResults();
        }
    });
}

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

// 复制富文本按钮（可直接粘贴到微信编辑器）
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
                
                copyRichTextButton.innerHTML = '<span class="btn-icon">✓</span>已复制！';
                copyRichTextButton.classList.add('copied');
                setTimeout(() => {
                    copyRichTextButton.innerHTML = '<span class="btn-icon">📋</span>复制富文本';
                    copyRichTextButton.classList.remove('copied');
                }, 2000);
            } catch (err) {
                console.error('复制富文本失败:', err);
                showError('复制富文本失败，请尝试"复制HTML"按钮');
            }
        }
    });
}

// 复制HTML按钮
if (copyHtmlButton) {
    copyHtmlButton.addEventListener('click', async () => {
        if (generatedHTML) {
            try {
                await navigator.clipboard.writeText(generatedHTML);
                copyHtmlButton.innerHTML = '<span class="btn-icon">✓</span>已复制！';
                copyHtmlButton.classList.add('copied');
                setTimeout(() => {
                    copyHtmlButton.innerHTML = '<span class="btn-icon">📄</span>复制 HTML';
                    copyHtmlButton.classList.remove('copied');
                }, 2000);
            } catch (err) {
                showError('复制失败，请手动复制内容');
            }
        }
    });
}

// 下载HTML按钮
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
            
            downloadButton.innerHTML = '<span class="btn-icon">✓</span>已下载！';
            downloadButton.classList.add('copied');
            setTimeout(() => {
                downloadButton.innerHTML = '<span class="btn-icon">💾</span>下载 HTML';
                downloadButton.classList.remove('copied');
            }, 2000);
        }
    });
}

// 从HTML中提取纯文本（用于备选的纯文本格式）
function getPlainText(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || '';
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
    if (normalizeImageHeightCheckbox) {
        normalizeImageHeightCheckbox.checked = false;
    }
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
        
        // 生成HTML（唯一输出源）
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

// 更新生成的HTML（唯一输出源）
function updateGeneratedHTML() {
    if (currentExperts.length === 0) {
        return;
    }
    const options = {
        normalizeImageHeight: normalizeImageHeightCheckbox ? normalizeImageHeightCheckbox.checked : false,
        imageHeightPx: 220
    };
    generatedHTML = renderWechatHTML(currentExperts, options);
}

// 渲染微信公众号HTML（唯一输出源 - 文章型排版）
function renderWechatHTML(experts, options = {}) {
    if (experts.length === 0) {
        return '<p>未找到专家数据</p>';
    }

    const normalizeHeight = options.normalizeImageHeight || false;
    const imageHeightPx = options.imageHeightPx || 220;
    let html = '';
    
    experts.forEach((expert, index) => {
        // 1. 章节标题（去掉【】包裹，直接作为文章标题）
        html += '<h2>' + escapeHtml(expert.name);
        if (expert.institution) {
            html += '｜' + escapeHtml(expert.institution);
        }
        html += '</h2>\n';

        // 2. 图片：作为章节视觉引导（不显示"【照片】"字段，没有图片则跳过）
        if (expert.photo) {
            let imgStyle = '';
            if (normalizeHeight) {
                imgStyle = `height:${imageHeightPx}px;max-width:100%;object-fit:contain;display:block;margin:16px auto;`;
            } else {
                imgStyle = 'max-width:100%;height:auto;display:block;margin:16px auto;';
            }
            html += '<img src="' + expert.photo + '" style="' + imgStyle + '" />\n';
        }

        // 3. 专家身份一句话（类似作者署名，使用灰色文字）
        if (expert.institution) {
            html += '<p><span style="color:#666;">' + escapeHtml(expert.institution) + '</span></p>\n';
        }

        // 4. 正文第一自然段：能力简介（去掉字段名，直接写成完整陈述）
        if (expert.capabilities) {
            const capabilities = expert.capabilities.toString().trim();
            html += '<p>' + escapeHtml(capabilities);
            // 如果能力简介不以句号结尾，补充句号
            if (!capabilities.endsWith('。') && !capabilities.endsWith('.')) {
                html += '。';
            }
            html += '</p>\n';
        }

        // 5. 正文第二自然段：过往合作情况（去掉字段名，改为文章段落或列表）
        if (expert.collaborations) {
            const collaborations = expert.collaborations.toString().trim();
            // 判断是列表型还是段落型
            if (collaborations.includes('\n') || collaborations.includes('；') || collaborations.includes(';') || collaborations.includes('、')) {
                // 列表型：使用 ul/li
                const items = collaborations.split(/[\n；;、]/).filter(item => item.trim());
                if (items.length > 1) {
                    html += '<ul>\n';
                    items.forEach(item => {
                        const trimmedItem = item.trim();
                        if (trimmedItem) {
                            html += '  <li>' + escapeHtml(trimmedItem);
                            // 如果列表项不以句号结尾，补充句号
                            if (!trimmedItem.endsWith('。') && !trimmedItem.endsWith('.')) {
                                html += '。';
                            }
                            html += '</li>\n';
                        }
                    });
                    html += '</ul>\n';
                } else {
                    // 只有一个项目，转为段落
                    html += '<p>' + escapeHtml(collaborations);
                    if (!collaborations.endsWith('。') && !collaborations.endsWith('.')) {
                        html += '。';
                    }
                    html += '</p>\n';
                }
            } else {
                // 段落型：直接作为段落
                html += '<p>' + escapeHtml(collaborations);
                if (!collaborations.endsWith('。') && !collaborations.endsWith('.')) {
                    html += '。';
                }
                html += '</p>\n';
            }
        }

        // 6. 延伸信息：合作建议/标签（放在正文末尾，弱化字段感）
        if (expert.suggestions) {
            const suggestions = expert.suggestions.toString().trim();
            // 判断是列表型还是段落型
            if (suggestions.includes('\n') || suggestions.includes('；') || suggestions.includes(';') || suggestions.includes('、')) {
                // 列表型：使用"合作方向建议："作为引导
                const items = suggestions.split(/[\n；;、]/).filter(item => item.trim());
                if (items.length > 1) {
                    html += '<p><strong>合作方向建议：</strong></p>\n';
                    html += '<ul>\n';
                    items.forEach(item => {
                        const trimmedItem = item.trim();
                        if (trimmedItem) {
                            html += '  <li>' + escapeHtml(trimmedItem) + '</li>\n';
                        }
                    });
                    html += '</ul>\n';
                } else {
                    // 只有一个项目，使用"关键词："作为引导
                    html += '<p><strong>关键词：</strong>' + escapeHtml(suggestions) + '</p>\n';
                }
            } else {
                // 段落型：使用"关键词："作为引导
                html += '<p><strong>关键词：</strong>' + escapeHtml(suggestions) + '</p>\n';
            }
        }

        // 7. 章节分隔（最后一条不加）
        if (index < experts.length - 1) {
            html += '<hr>\n';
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

// 显示结果（预览区必须与导出内容一致）
function displayResults() {
    if (currentExperts.length === 0) {
        return;
    }
    
    // 预览区直接使用与导出一致的HTML（不使用额外CSS类）
    previewArea.innerHTML = generatedHTML;
    
    // 显示结果区域
    resultSection.style.display = 'block';
    
    // 滚动到结果区域
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
