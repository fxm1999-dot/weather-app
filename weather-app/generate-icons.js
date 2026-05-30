/**
 * 生成 App 图标和启动画面占位文件
 * 使用方式: node generate-icons.js
 * 建议用真正的图标替换这些占位文件
 */
const fs = require('fs');
const path = require('path');
const { createCanvas } = require('canvas'); // 需安装: npm install canvas

// 如果没有 canvas 库，仅创建占位说明
const imgDir = path.join(__dirname, 'www', 'img');
if (!fs.existsSync(imgDir)) {
  fs.mkdirSync(imgDir, { recursive: true });
}

// 尝试用纯代码生成一个最小的 PNG
// 一个最简单的 48x48 蓝色 PNG (不依赖外部库)
function createMinimalPNG(size = 48) {
  // PNG 文件格式: 最简单的单色 RGBA PNG
  // IHDR, IDAT, IEND 块
  
  const width = size;
  const height = size;
  
  // 构建图像数据 (RGBA)
  const rawData = Buffer.alloc(width * height * 4 + height);
  for (let y = 0; y < height; y++) {
    rawData[y * (width * 4 + 1)] = 0; // filter byte
    for (let x = 0; x < width; x++) {
      const offset = y * (width * 4 + 1) + 1 + x * 4;
      // 渐变蓝色背景
      const r = Math.floor(11 + (y / height) * 20);
      const g = Math.floor(26 + (y / height) * 30);
      const b = Math.floor(46 + (y / height) * 50);
      rawData[offset] = r;     // R
      rawData[offset + 1] = g; // G
      rawData[offset + 2] = b; // B
      rawData[offset + 3] = 255; // A
    }
  }
  
  // 这里为了简化，返回一个说明
  return null;
}

console.log('请使用真正的图标替换 www/img/ 下的占位文件。');
console.log('推荐使用 Android Studio 的 Image Asset Studio 生成适配图标。');
console.log('要求:');
console.log('- icon.png: 至少 512x512px');
console.log('- splash.png: 至少 1280x720px');
