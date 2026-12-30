const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const loading = document.getElementById('loading');
const loadingText = document.getElementById('loadingText');
const errorMessage = document.getElementById('errorMessage');
const imageContainer = document.getElementById('imageContainer');
const canvas = document.getElementById('imageCanvas');
const ctx = canvas.getContext('2d');
const downloadBtn = document.getElementById('downloadBtn');


const imageDropZone = document.getElementById('imageDropZone');
const imageFileInput = document.getElementById('imageFileInput');
const imagePreview = document.getElementById('imagePreview');
const previewImage = document.getElementById('previewImage');
const previewFileName = document.getElementById('previewFileName');
const previewImageSize = document.getElementById('previewImageSize');
const convertBtn = document.getElementById('convertBtn');

let currentFileName = 'image';
let currentImageFile = null;


const segments = document.querySelectorAll('.segment');
const tabPanels = document.querySelectorAll('.tab-panel');
const pageTitle = document.getElementById('pageTitle');
const pageSubtitle = document.getElementById('pageSubtitle');
const titlebarTitle = document.querySelector('.titlebar-title');

segments.forEach(segment => {
    segment.addEventListener('click', () => {
        const tabName = segment.dataset.tab;
        
        segments.forEach(s => s.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));
        
        segment.classList.add('active');
        document.getElementById(`${tabName}Tab`).classList.add('active');
        
        
        if (tabName === 'viewer') {
            pageTitle.textContent = 'CMR 查看器';
            pageSubtitle.textContent = '上传 .cmr 文件，解码并预览 PNG RGBA 数据';
            titlebarTitle.textContent = 'CMR 查看器';
        } else {
            pageTitle.textContent = 'CMR 转换';
            pageSubtitle.textContent = '将 PNG/JPG 图像转换为 .cmr 格式';
            titlebarTitle.textContent = 'CMR 转换';
        }
        
        
        hideError();
        loading.style.display = 'none';
    });
});


dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});


dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
        handleFile(e.dataTransfer.files[0]);
    }
});


imageDropZone.addEventListener('click', () => imageFileInput.click());
imageFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleImageFiles(e.target.files);
    }
    imageFileInput.value = '';  
});


imageDropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    imageDropZone.classList.add('drag-over');
});

imageDropZone.addEventListener('dragleave', () => {
    imageDropZone.classList.remove('drag-over');
});

imageDropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    imageDropZone.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
        handleImageFiles(e.dataTransfer.files);
    }
});


convertBtn.addEventListener('click', convertToCMR);


downloadBtn.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = `${currentFileName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
});

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    imageContainer.style.display = 'none';
}

function hideError() {
    errorMessage.style.display = 'none';
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}


function handleImageFile(file) {
    if (!file.type.startsWith('image/')) {
        showError('请上传图像文件');
        return;
    }

    hideError();
    currentImageFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        previewImage.hidden = false;
        previewFileName.textContent = file.name;
        
        
        const img = new Image();
        img.onload = () => {
            previewImageSize.textContent = `${img.width} × ${img.height}`;
            imagePreview.style.display = 'block';
            convertBtn.style.display = 'block';
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}


 
function imageFileToCMRBlob(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = img.width;
                tempCanvas.height = img.height;
                const tempCtx = tempCanvas.getContext('2d');

                 
                tempCtx.translate(0, img.height);
                tempCtx.scale(1, -1);
                tempCtx.drawImage(img, 0, 0);

                const rgbaData = tempCtx.getImageData(0, 0, img.width, img.height).data;
                const compressed = pako.deflate(rgbaData);
                resolve(new Blob([compressed], { type: 'application/octet-stream' }));
            } catch (error) {
                reject(error);
            } finally {
                URL.revokeObjectURL(url);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('无法加载图像'));
        };
        img.src = url;
    });
}


function cmrNameFor(fileName) {
    return fileName.replace(/\.[^.]+$/, '') + '.cmr';
}


function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'success-toast';
    successDiv.textContent = message;
    document.querySelector('.content').appendChild(successDiv);
    
    setTimeout(() => {
        successDiv.remove();
    }, 3000);
}

async function convertToCMR() {
    if (!currentImageFile) {
        showError('请先选择图像文件');
        return;
    }

    loadingText.textContent = '正在转换...';
    loading.style.display = 'block';
    convertBtn.disabled = true;

    try {
        const blob = await imageFileToCMRBlob(currentImageFile);
        downloadBlob(blob, cmrNameFor(currentImageFile.name));
        loading.style.display = 'none';
        convertBtn.disabled = false;
        showSuccess(`转换成功！文件大小: ${formatFileSize(blob.size)}`);
    } catch (error) {
        showError(`转换失败: ${error.message}`);
        loading.style.display = 'none';
        convertBtn.disabled = false;
        console.error(error);
    }
}

function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = fileName;
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
}


 

const batchPanel = document.getElementById('batchPanel');
const batchList = document.getElementById('batchList');
const batchCount = document.getElementById('batchCount');
const batchZipBtn = document.getElementById('batchZipBtn');
const batchClearBtn = document.getElementById('batchClearBtn');

let batchFiles = [];
let batchBusy = false;

function isImageFile(file) {
    return file.type.startsWith('image/');
}

function handleImageFiles(files) {
    const images = [...files].filter(isImageFile);
    if (!images.length) {
        showError('请上传图像文件');
        return;
    }
    hideError();
    if (images.length === 1 && !batchFiles.length) {
         
        handleImageFile(images[0]);
        return;
    }
    currentImageFile = null;
    previewImage.hidden = true;
    imagePreview.style.display = 'none';
    convertBtn.style.display = 'none';
    batchFiles = batchFiles.concat(images);
    renderBatch();
}

function renderBatch() {
    batchPanel.style.display = batchFiles.length ? 'block' : 'none';
    batchCount.textContent = `${batchFiles.length} 张`;
    batchList.innerHTML = '';
    batchFiles.forEach((file, index) => {
        const item = document.createElement('div');
        item.className = 'batch-item';

        const thumb = document.createElement('img');
        thumb.className = 'batch-thumb';
        thumb.alt = '';
        thumb.src = URL.createObjectURL(file);
        thumb.onload = () => URL.revokeObjectURL(thumb.src);

        const name = document.createElement('span');
        name.className = 'batch-name';
        name.textContent = file.name;
        name.title = `${file.name} · ${formatFileSize(file.size)}`;

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'batch-remove';
        remove.innerHTML = '<svg viewBox="0 -960 960 960" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z"/></svg>';
        remove.title = '移除';
        remove.setAttribute('aria-label', '移除');
        remove.addEventListener('click', () => {
            if (batchBusy) return;
            batchFiles.splice(index, 1);
            renderBatch();
        });

        item.appendChild(thumb);
        item.appendChild(name);
        item.appendChild(remove);
        batchList.appendChild(item);
    });
}

batchClearBtn.addEventListener('click', () => {
    if (batchBusy) return;
    batchFiles = [];
    renderBatch();
});

batchZipBtn.addEventListener('click', async () => {
    if (!batchFiles.length || batchBusy) return;
    batchBusy = true;
    batchZipBtn.disabled = true;
    loadingText.textContent = `正在转换 ${batchFiles.length} 张图...`;
    loading.style.display = 'block';

    const entries = [];
    const failed = [];
    const usedNames = new Map();
    for (const file of batchFiles) {
        try {
            const blob = await imageFileToCMRBlob(file);
             
            let name = cmrNameFor(file.name);
            const seen = usedNames.get(name) || 0;
            usedNames.set(name, seen + 1);
            if (seen) name = name.replace(/\.cmr$/, ` (${seen + 1}).cmr`);
            entries.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
        } catch (error) {
            failed.push(file.name);
            console.error(error);
        }
    }

    loading.style.display = 'none';
    batchZipBtn.disabled = false;
    batchBusy = false;

    if (entries.length) {
        downloadBlob(buildZip(entries), 'cmr-batch.zip');
    }
    if (failed.length) {
        showError(`${failed.length} 张转换失败：${failed.join('、')}`);
    }
    if (entries.length) {
        showSuccess(`已打包 ${entries.length} 个 CMR 文件${failed.length ? `，${failed.length} 张失败` : ''}`);
    }
});

 
const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

function writeUint(view, offset, value, bytes) {
    for (let i = 0; i < bytes; i++) view.setUint8(offset + i, (value >>> (8 * i)) & 0xff);
}

function dosDateTime(date) {
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return { time, day };
}

function buildZip(entries) {
    const encoder = new TextEncoder();
    const { time, day } = dosDateTime(new Date());
    const parts = [];
    const central = [];
    let offset = 0;

    for (const entry of entries) {
        const nameBytes = encoder.encode(entry.name);
        const crc = crc32(entry.data);
        const local = new Uint8Array(30 + nameBytes.length);
        const view = new DataView(local.buffer);
        writeUint(view, 0, 0x04034b50, 4);       
        writeUint(view, 4, 20, 2);               
        writeUint(view, 6, 0x0800, 2);           
        writeUint(view, 8, 0, 2);                
        writeUint(view, 10, time, 2);
        writeUint(view, 12, day, 2);
        writeUint(view, 14, crc, 4);
        writeUint(view, 18, entry.data.length, 4);
        writeUint(view, 22, entry.data.length, 4);
        writeUint(view, 26, nameBytes.length, 2);
        writeUint(view, 28, 0, 2);
        local.set(nameBytes, 30);

        parts.push(local, entry.data);

        const dir = new Uint8Array(46 + nameBytes.length);
        const dview = new DataView(dir.buffer);
        writeUint(dview, 0, 0x02014b50, 4);      
        writeUint(dview, 4, 20, 2);
        writeUint(dview, 6, 20, 2);
        writeUint(dview, 8, 0x0800, 2);
        writeUint(dview, 10, 0, 2);
        writeUint(dview, 12, time, 2);
        writeUint(dview, 14, day, 2);
        writeUint(dview, 16, crc, 4);
        writeUint(dview, 20, entry.data.length, 4);
        writeUint(dview, 24, entry.data.length, 4);
        writeUint(dview, 28, nameBytes.length, 2);
        writeUint(dview, 42, offset, 4);
        dir.set(nameBytes, 46);
        central.push(dir);

        offset += local.length + entry.data.length;
    }

    const centralSize = central.reduce((sum, d) => sum + d.length, 0);
    const end = new Uint8Array(22);
    const eview = new DataView(end.buffer);
    writeUint(eview, 0, 0x06054b50, 4);          
    writeUint(eview, 8, entries.length, 2);
    writeUint(eview, 10, entries.length, 2);
    writeUint(eview, 12, centralSize, 4);
    writeUint(eview, 16, offset, 4);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
}


function findImageDimensions(pixelCount) {
    if (pixelCount <= 0) return [];

    const results = [];
    const maxDimension = 10000;

    
    const commonSizes = [
        [256, 256], [512, 512], [1024, 1024], [2048, 2048], [4096, 4096],
        [640, 480], [800, 600], [1024, 768], [1280, 720], [1280, 800],
        [1280, 1024], [1366, 768], [1440, 900], [1600, 900], [1600, 1200],
        [1920, 1080], [1920, 1200], [2560, 1440], [2560, 1600], [3840, 2160],
        [320, 480], [375, 667], [414, 896], [390, 844], [393, 852],
        [128, 128], [64, 64], [32, 32], [16, 16],
    ];

    
    for (const [w, h] of commonSizes) {
        if (w * h === pixelCount && w <= maxDimension && h <= maxDimension) {
            results.push({ width: w, height: h, score: 1000 });
        }
    }

    
    const sqrt = Math.floor(Math.sqrt(pixelCount));
    for (let w = sqrt; w >= 1; w--) {
        if (pixelCount % w === 0) {
            const h = pixelCount / w;
            if (w <= maxDimension && h <= maxDimension) {
                const ratio = Math.min(w, h) / Math.max(w, h);
                results.push({ width: w, height: h, score: ratio * 100 });
            }
        }
    }

    results.sort((a, b) => b.score - a.score);
    return results;
}

async function handleFile(file) {
    hideError();
    imageContainer.style.display = 'none';
    document.getElementById('dimensionSelector').style.display = 'none';

    if (!file.name.endsWith('.cmr')) {
        showError('请上传 .cmr 格式的文件');
        return;
    }

    loading.style.display = 'block';
    currentFileName = file.name.replace('.cmr', '');

    try {
        const arrayBuffer = await file.arrayBuffer();
        const uint8Array = new Uint8Array(arrayBuffer);
        
        
        const decompressed = pako.inflate(uint8Array);

        if (decompressed.length % 4 !== 0) {
            throw new Error('解压后的数据长度不是 RGBA 格式的整数倍');
        }

        const pixelCount = decompressed.length / 4;
        const dimensions = findImageDimensions(pixelCount);

        if (dimensions.length === 0) {
            showError(`无法识别图像尺寸。像素总数: ${pixelCount}`);
            loading.style.display = 'none';
            return;
        }

        
        if (dimensions.length > 1 && dimensions[0].score < 1000 && dimensions.length > 5) {
            showDimensionSelector(dimensions.slice(0, 5), decompressed, file);
        } else {
            const { width, height } = dimensions[0];
            renderImage(decompressed, width, height);

            document.getElementById('imageWidth').textContent = width;
            document.getElementById('imageHeight').textContent = height;
            document.getElementById('fileSize').textContent = formatFileSize(file.size);

            imageContainer.style.display = 'block';
        }
    } catch (error) {
        showError(`解码失败: ${error.message}`);
        console.error(error);
    } finally {
        loading.style.display = 'none';
    }
}

function showDimensionSelector(dimensions, decompressed, file) {
    const selector = document.getElementById('dimensionSelector');
    const optionsContainer = document.getElementById('dimensionOptions');

    optionsContainer.innerHTML = '';

    dimensions.forEach(dim => {
        const btn = document.createElement('button');
        btn.className = 'dimension-option';
        btn.textContent = `${dim.width} × ${dim.height}`;
        btn.addEventListener('click', () => {
            renderImage(decompressed, dim.width, dim.height);

            document.getElementById('imageWidth').textContent = dim.width;
            document.getElementById('imageHeight').textContent = dim.height;
            document.getElementById('fileSize').textContent = formatFileSize(file.size);

            selector.style.display = 'none';
            imageContainer.style.display = 'block';
        });
        optionsContainer.appendChild(btn);
    });

    selector.style.display = 'block';
}

function renderImage(rgbaData, width, height) {
    canvas.width = width;
    canvas.height = height;

    const imageData = ctx.createImageData(width, height);

    
    for (let y = 0; y < height; y++) {
        const srcRow = (height - 1 - y) * width * 4;
        const dstRow = y * width * 4;
        for (let x = 0; x < width; x++) {
            const srcIdx = srcRow + x * 4;
            const dstIdx = dstRow + x * 4;
            imageData.data[dstIdx] = rgbaData[srcIdx];
            imageData.data[dstIdx + 1] = rgbaData[srcIdx + 1];
            imageData.data[dstIdx + 2] = rgbaData[srcIdx + 2];
            imageData.data[dstIdx + 3] = rgbaData[srcIdx + 3];
        }
    }

    ctx.putImageData(imageData, 0, 0);
}
