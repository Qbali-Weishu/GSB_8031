const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const testImagesDir = path.join(__dirname, 'test-images');
const outputDir = path.join(__dirname, 'test-output');

if (!fs.existsSync(testImagesDir)) {
  fs.mkdirSync(testImagesDir, { recursive: true });
}

const testImages = [
  {
    name: 'large-landscape.jpg',
    width: 1920,
    height: 1080,
    format: 'jpeg',
    quality: 95,
    description: '大尺寸横向图片 (1920x1080) - 宽度优先'
  },
  {
    name: 'large-portrait.png',
    width: 1080,
    height: 1920,
    format: 'png',
    quality: 95,
    description: '大尺寸纵向图片 (1080x1920) - 高度优先'
  },
  {
    name: 'medium-image.jpg',
    width: 1200,
    height: 800,
    format: 'jpeg',
    quality: 90,
    description: '中等尺寸图片 (1200x800)'
  },
  {
    name: 'square-image.png',
    width: 1000,
    height: 1000,
    format: 'png',
    quality: 95,
    description: '正方形图片 (1000x1000)'
  },
  {
    name: 'small-image.jpg',
    width: 600,
    height: 400,
    format: 'jpeg',
    quality: 85,
    description: '小尺寸图片 (600x400)'
  },
  {
    name: 'conflict-test.jpg',
    width: 800,
    height: 600,
    format: 'jpeg',
    quality: 90,
    description: '文件名冲突测试图片 - JPEG版本'
  },
  {
    name: 'conflict-test.png',
    width: 800,
    height: 600,
    format: 'png',
    quality: 90,
    description: '文件名冲突测试图片 - PNG版本 (同名不同后缀)'
  }
];

async function generateGradientImage(width, height, outputPath, format, quality) {
  const imageBuffer = await sharp({
    create: {
      width: width,
      height: height,
      channels: 3,
      background: { r: 255, g: 255, b: 255 }
    }
  })
  .raw()
  .toBuffer();

  const gradientData = new Uint8Array(imageBuffer);
  
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 3;
      
      const r = Math.floor((x / width) * 255);
      const g = Math.floor((y / height) * 255);
      const b = Math.floor(((x + y) / (width + height)) * 255);
      
      gradientData[index] = r;
      gradientData[index + 1] = g;
      gradientData[index + 2] = b;
    }
  }
  
  let image = sharp(gradientData, {
    raw: {
      width: width,
      height: height,
      channels: 3
    }
  });
  
  if (format === 'jpeg') {
    image = image.jpeg({ quality: quality });
  } else if (format === 'png') {
    image = image.png({ quality: quality, compressionLevel: 2 });
  }
  
  await image.toFile(outputPath);
}

async function generateTestImages() {
  console.log('=== 生成测试图片 ===');
  
  for (const image of testImages) {
    const outputPath = path.join(testImagesDir, image.name);
    
    console.log(`生成 ${image.description}...`);
    
    await generateGradientImage(
      image.width,
      image.height,
      outputPath,
      image.format,
      image.quality
    );
    
    const stats = fs.statSync(outputPath);
    console.log(`  文件大小: ${(stats.size / 1024).toFixed(2)} KB`);
  }
  
  console.log('');
  console.log('=== 测试图片生成完成 ===');
  console.log(`所有图片已保存到: ${testImagesDir}`);
}

generateTestImages().catch(console.error);
