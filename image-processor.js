const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.tiff', '.bmp'];

function isValidImageExtension(extension) {
  return IMAGE_EXTENSIONS.includes(extension.toLowerCase());
}

function getImageFiles(directory) {
  const files = fs.readdirSync(directory);
  const imageFiles = [];
  
  files.forEach(file => {
    const filePath = path.join(directory, file);
    const stats = fs.statSync(filePath);
    
    if (stats.isFile()) {
      const extension = path.extname(file);
      if (isValidImageExtension(extension)) {
        imageFiles.push(filePath);
      }
    }
  });
  
  return imageFiles;
}

function calculateNewDimensions(width, height, maxWidth, maxHeight) {
  if (!maxWidth && !maxHeight) {
    return { width, height };
  }
  
  let newWidth = width;
  let newHeight = height;
  
  const maxDimension = maxWidth || maxHeight;
  
  if (width > height) {
    if (width > maxDimension) {
      newWidth = maxDimension;
      newHeight = Math.round((maxDimension / width) * height);
    }
  } else {
    if (height > maxDimension) {
      newHeight = maxDimension;
      newWidth = Math.round((maxDimension / height) * width);
    }
  }
  
  return { width: newWidth, height: newHeight };
}

async function processImage(inputPath, outputDir, options) {
  const { format, quality, maxWidth, maxHeight } = options;
  const inputFilename = path.basename(inputPath, path.extname(inputPath));
  const outputExtension = format.toLowerCase() === 'webp' ? '.webp' : '.jpg';
  const outputPath = path.join(outputDir, `${inputFilename}${outputExtension}`);
  
  const image = sharp(inputPath);
  const metadata = await image.metadata();
  
  const originalWidth = metadata.width;
  const originalHeight = metadata.height;
  
  const { width: newWidth, height: newHeight } = calculateNewDimensions(
    originalWidth, 
    originalHeight, 
    maxWidth, 
    maxHeight
  );
  
  let processedImage = image.resize({
    width: newWidth,
    height: newHeight,
    fit: 'contain',
    withoutEnlargement: true
  });
  
  if (format.toLowerCase() === 'webp') {
    processedImage = processedImage.webp({ quality: parseInt(quality) });
  } else {
    processedImage = processedImage.jpeg({ quality: parseInt(quality) });
  }
  
  await processedImage.toFile(outputPath);
  
  const inputStats = fs.statSync(inputPath);
  const outputStats = fs.statSync(outputPath);
  
  return {
    input: {
      path: inputPath,
      width: originalWidth,
      height: originalHeight,
      size: inputStats.size
    },
    output: {
      path: outputPath,
      width: newWidth,
      height: newHeight,
      size: outputStats.size
    },
    format,
    quality
  };
}

async function processAllImages(inputDir, outputDir, options) {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  const imageFiles = getImageFiles(inputDir);
  
  if (imageFiles.length === 0) {
    console.log(`在输入目录 ${inputDir} 中未找到图片文件`);
    return [];
  }
  
  console.log(`找到 ${imageFiles.length} 个图片文件`);
  
  const results = [];
  
  for (const imageFile of imageFiles) {
    try {
      console.log(`处理中: ${path.basename(imageFile)}`);
      const result = await processImage(imageFile, outputDir, options);
      results.push(result);
      
      const compressionPercent = ((1 - result.output.size / result.input.size) * 100).toFixed(2);
      console.log(`  完成: ${result.output.width}x${result.output.height}, 压缩率: ${compressionPercent}%`);
    } catch (error) {
      console.error(`处理图片 ${imageFile} 时出错:`, error.message);
    }
  }
  
  return results;
}

module.exports = {
  processAllImages,
  processImage,
  calculateNewDimensions,
  getImageFiles
};
