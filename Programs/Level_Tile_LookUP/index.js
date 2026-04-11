function program() {
  function a() {
    (b.value = parseInt(b.value)),
      b.value > RollingSky.maxtile && (b.value = RollingSky.maxtile),
      0 > b.value && (b.value = 0),
      "" == b.value && (b.value = 0);
    
    const tileNum = b.value ? parseInt(b.value) : 0;
    // 保留 tile-preview 类，同时添加数字类
    c.className = 'tile-preview ' + tileNum;
    
    var a = obstacledat.obstacles[tileNum],
      f = "No GeoBuffers / Types (Yet)";
    0 == !a.geobuffers.all.length && (f = a.geotype);
    var g = "No Geobuffers",
      h = "";
    if (
      ((h = a.geotype + " (" + PrefabType[a.geotype] + ")"),
      0 < a.geobuffers.all.length)
    ) {
      g = "";
      for (var j = 0; j < a.geobuffers.all.length; j++)
        g += a.geobuffers.all[j] + "," + a.geotype + ",#<br>";
    }
    (d.innerHTML =
      "<c-lb>Name</c-lb>: " +
      a.name +
      "<br><c-lb>GeoBuffers</c-lb>: " +
      a.geobuffers.all.join(", ") +
      "<br><c-lb>GeoType</c-lb>: " +
      h),
      (e.innerHTML = g);
  }
  const b = document.getElementById("lookup"),
    c = document.getElementById("previewicon"),
    d = document.getElementById("innerdata"),
    e = document.getElementById("geoexp"),
    f = window.location.search,
    g = new URLSearchParams(f),
    h = g.get("t");
  null != h && (b.value = h);
  
  // 测试图片加载
  const testImg = new Image();
  testImg.onload = function() {
    console.log('✓ Tileset image loaded successfully:', testImg.width, 'x', testImg.height);
  };
  testImg.onerror = function() {
    console.error('✗ Failed to load tileset image');
  };
  testImg.src = 'tileset/tileset01.png';
  
  setInterval(function () {
      a();
    });
}

// ====================================
// macOS Window Interactions
// ====================================

function setupWindowFeatures() {
  const windowEl = document.getElementById('mainWindow');
  const titlebar = document.getElementById('titlebar');
  
  // 窗口拖拽
  let isDragging = false;
  let startX, startY, initialLeft, initialTop;
  
  titlebar.addEventListener('mousedown', (e) => {
    // 如果点击的是红绿灯按钮，不拖拽
    if (e.target.closest('.traffic-light')) return;
    
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    
    const rect = windowEl.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    
    windowEl.style.transform = 'none';
    windowEl.style.left = initialLeft + 'px';
    windowEl.style.top = initialTop + 'px';
    
    e.preventDefault();
  });
  
  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    
    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;
    
    windowEl.style.left = (initialLeft + deltaX) + 'px';
    windowEl.style.top = (initialTop + deltaY) + 'px';
  });
  
  document.addEventListener('mouseup', () => {
    isDragging = false;
  });
  
  // 红绿灯按钮功能
  const closeBtn = document.querySelector('.traffic-light.close');
  const minimizeBtn = document.querySelector('.traffic-light.minimize');
  const maximizeBtn = document.querySelector('.traffic-light.maximize');
  
  let isMaximized = false;
  let previousState = null;
  
  // 关闭窗口
  closeBtn.addEventListener('click', () => {
    windowEl.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    windowEl.style.opacity = '0';
    windowEl.style.transform = 'scale(0.95)';
    setTimeout(() => {
      windowEl.style.display = 'none';
    }, 300);
  });
  
  // 最小化窗口
  minimizeBtn.addEventListener('click', () => {
    windowEl.style.transition = 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
    windowEl.style.transform = 'scale(0.1) translateY(1000px)';
    windowEl.style.opacity = '0';
    
    // 点击桌面恢复
    setTimeout(() => {
      windowEl.style.display = 'none';
      const desktop = document.querySelector('.desktop-background');
      desktop.style.cursor = 'pointer';
      desktop.onclick = () => {
        windowEl.style.display = 'flex';
        setTimeout(() => {
          windowEl.style.transform = 'translate(-50%, -50%) scale(1)';
          windowEl.style.opacity = '1';
        }, 10);
        desktop.style.cursor = 'default';
        desktop.onclick = null;
      };
    }, 400);
  });
  
  // 最大化/恢复窗口
  maximizeBtn.addEventListener('click', () => {
    windowEl.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
    
    if (!isMaximized) {
      previousState = {
        width: windowEl.style.width || windowEl.offsetWidth + 'px',
        height: windowEl.style.height || windowEl.offsetHeight + 'px',
        top: windowEl.style.top,
        left: windowEl.style.left,
        transform: windowEl.style.transform
      };
      
      windowEl.style.width = '100vw';
      windowEl.style.height = '100vh';
      windowEl.style.top = '0';
      windowEl.style.left = '0';
      windowEl.style.transform = 'none';
      windowEl.style.borderRadius = '0';
      isMaximized = true;
    } else {
      windowEl.style.width = previousState.width;
      windowEl.style.height = previousState.height;
      windowEl.style.top = previousState.top;
      windowEl.style.left = previousState.left;
      windowEl.style.transform = previousState.transform;
      windowEl.style.borderRadius = '12px';
      isMaximized = false;
    }
  });
  
  // 双击标题栏最大化
  titlebar.addEventListener('dblclick', (e) => {
    if (e.target.closest('.traffic-light')) return;
    maximizeBtn.click();
  });
}

program();

// 初始化窗口功能
setupWindowFeatures();

// ====================================
// 主题切换功能
// ====================================

function setupThemeToggle() {
  const themeToggle = document.getElementById('themeToggle');
  const html = document.documentElement;
  
  // 从 localStorage 读取保存的主题
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light') {
    html.setAttribute('data-theme', 'light');
  }
  
  // 切换主题
  themeToggle.addEventListener('click', () => {
    const currentTheme = html.getAttribute('data-theme');
    
    if (currentTheme === 'light') {
      html.removeAttribute('data-theme');
      localStorage.setItem('theme', 'dark');
    } else {
      html.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
    }
  });
}

setupThemeToggle();
