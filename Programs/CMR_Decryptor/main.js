const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const loading = document.getElementById('loading');
const loadingText = document.getElementById('loadingText');
const errorMessage = document.getElementById('errorMessage');
const imageContainer = document.getElementById('imageContainer');
const canvas = document.getElementById('imageCanvas');
const ctx = canvas.getContext('2d');
const downloadBtn = document.getElementById('downloadBtn');

// 深色模式切换
const darkModeToggle = document.getElementById('darkModeToggle');

// 初始化深色模式状态
function initDarkMode() {
    const savedMode = localStorage.getItem('darkMode');
    if (savedMode !== null) {
        if (savedMode === 'true') {
            document.documentElement.classList.add('dark-mode');
        }
    } else {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.documentElement.classList.add('dark-mode');
        }
    }
}

// 切换深色模式
function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', isDark);
}

// 监听系统主题变化
if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (localStorage.getItem('darkMode') === null) {
            if (e.matches) {
                document.documentElement.classList.add('dark-mode');
            } else {
                document.documentElement.classList.remove('dark-mode');
            }
        }
    });
}

// 初始化
initDarkMode();

// 绑定切换事件
darkModeToggle.addEventListener('click', toggleDarkMode);

// 转换器相关元素
const imageDropZone = document.getElementById('imageDropZone');
const imageFileInput = document.getElementById('imageFileInput');
const imagePreview = document.getElementById('imagePreview');
const previewImage = document.getElementById('previewImage');
const previewFileName = document.getElementById('previewFileName');
const previewImageSize = document.getElementById('previewImageSize');
const convertBtn = document.getElementById('convertBtn');

let currentFileName = 'image';
let currentImageFile = null;

// Tab 切换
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
        
        // 切换标题
        if (tabName === 'viewer') {
            pageTitle.textContent = 'CMR 查看器';
            pageSubtitle.textContent = '上传 .cmr 文件，解码并预览 PNG RGBA 数据';
            titlebarTitle.textContent = 'CMR 查看器';
        } else {
            pageTitle.textContent = 'CMR 转换';
            pageSubtitle.textContent = '将 PNG/JPG 图像转换为 .cmr 格式';
            titlebarTitle.textContent = 'CMR 转换';
        }
        
        // 隐藏错误和加载状态
        hideError();
        loading.style.display = 'none';
    });
});

// 点击上传
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFile(e.target.files[0]);
    }
});

// 拖拽上传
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

// 图像转换器 - 点击上传
imageDropZone.addEventListener('click', () => imageFileInput.click());
imageFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleImageFile(e.target.files[0]);
    }
});

// 图像转换器 - 拖拽上传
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
        handleImageFile(e.dataTransfer.files[0]);
    }
});

// 转换按钮
convertBtn.addEventListener('click', convertToCMR);

// 下载 PNG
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

// 处理图像文件用于转换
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
        
        // 获取图像尺寸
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

// 转换为 CMR 文件
async function convertToCMR() {
    if (!currentImageFile) {
        showError('请先选择图像文件');
        return;
    }

    loadingText.textContent = '正在转换...';
    loading.style.display = 'block';
    convertBtn.disabled = true;

    try {
        // 加载图像
        const img = new Image();
        img.onload = async () => {
            try {
                // 创建 Canvas 并绘制图像（上下翻转）
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = img.width;
                tempCanvas.height = img.height;
                const tempCtx = tempCanvas.getContext('2d');

                // 上下翻转图像（与查看器相反）
                tempCtx.translate(0, img.height);
                tempCtx.scale(1, -1);
                tempCtx.drawImage(img, 0, 0);

                // 获取 RGBA 数据
                const imageData = tempCtx.getImageData(0, 0, img.width, img.height);
                const rgbaData = imageData.data;

                // 使用 pako 压缩
                const compressed = pako.deflate(rgbaData);

                // 下载 .cmr 文件
                const blob = new Blob([compressed], { type: 'application/octet-stream' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                const outputFileName = currentImageFile.name.replace(/\.[^.]+$/, '') + '.cmr';
                link.download = outputFileName;
                link.href = url;
                link.click();
                URL.revokeObjectURL(url);

                loading.style.display = 'none';
                convertBtn.disabled = false;
                
                // 显示成功消息
                showSuccess(`转换成功！文件大小: ${formatFileSize(compressed.length)}`);
            } catch (error) {
                showError(`转换失败: ${error.message}`);
                loading.style.display = 'none';
                convertBtn.disabled = false;
                console.error(error);
            }
        };

        img.onerror = () => {
            showError('无法加载图像');
            loading.style.display = 'none';
            convertBtn.disabled = false;
        };

        img.src = previewImage.src;
    } catch (error) {
        showError(`转换失败: ${error.message}`);
        loading.style.display = 'none';
        convertBtn.disabled = false;
        console.error(error);
    }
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

// 自动识别图像尺寸
function findImageDimensions(pixelCount) {
    if (pixelCount <= 0) return [];

    const results = [];
    const maxDimension = 10000;

    // 常见图像尺寸列表
    const commonSizes = [
        [256, 256], [512, 512], [1024, 1024], [2048, 2048], [4096, 4096],
        [640, 480], [800, 600], [1024, 768], [1280, 720], [1280, 800],
        [1280, 1024], [1366, 768], [1440, 900], [1600, 900], [1600, 1200],
        [1920, 1080], [1920, 1200], [2560, 1440], [2560, 1600], [3840, 2160],
        [320, 480], [375, 667], [414, 896], [390, 844], [393, 852],
        [128, 128], [64, 64], [32, 32], [16, 16],
    ];

    // 先检查常见尺寸
    for (const [w, h] of commonSizes) {
        if (w * h === pixelCount && w <= maxDimension && h <= maxDimension) {
            results.push({ width: w, height: h, score: 1000 });
        }
    }

    // 尝试因数分解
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
        
        // 解压 zlib 数据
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

        // 多个可能尺寸时让用户选择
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

    // 上下翻转图像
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
