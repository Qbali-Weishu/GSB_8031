const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const testImagesDir = path.join(__dirname, 'test-images');
const testOutputDir = path.join(__dirname, 'test-output');

async function verifyResults() {
  console.log('=== 验证处理结果 ===');
  console.log('');
  
  const inputFiles = fs.readdirSync(testImagesDir);
  const outputFiles = fs.readdirSync(testOutputDir);
  
  console.log(`输入目录文件数: ${inputFiles.length}`);
  console.log(`输出目录文件数: ${outputFiles.length}`);
  console.log('');
  
  const maxWidthLimit = 800;
  
  for (const inputFile of inputFiles) {
    const inputPath = path.join(testImagesDir, inputFile);
    const inputStats = fs.statSync(inputPath);
    const inputMetadata = await sharp(inputPath).metadata();
    
    const baseName = path.basename(inputFile, path.extname(inputFile));
    const expectedOutputFileName = `${baseName}.webp`;
    const outputPath = path.join(testOutputDir, expectedOutputFileName);
    
    if (!fs.existsSync(outputPath)) {
      console.log(`❌ 未找到输出文件: ${expectedOutputFileName}`);
      continue;
    }
    
    const outputStats = fs.statSync(outputPath);
    const outputMetadata = await sharp(outputPath).metadata();
    
    const compressionPercent = ((1 - outputStats.size / inputStats.size) * 100).toFixed(2);
    const aspectRatioMatches = (
      Math.abs(inputMetadata.width / inputMetadata.height - outputMetadata.width / outputMetadata.height) < 0.01
    );
    
    const sizeLimitOk = (
      (outputMetadata.width <= maxWidthLimit) && 
      (outputMetadata.height <= maxWidthLimit || outputMetadata.width === maxWidthLimit)
    );
    
    const isWebp = outputMetadata.format === 'webp';
    
    console.log(`📄 文件名: ${inputFile}`);
    console.log(`  原始尺寸: ${inputMetadata.width}x${inputMetadata.height} px`);
    console.log(`  输出尺寸: ${outputMetadata.width}x${outputMetadata.height} px`);
    console.log(`  原始大小: ${(inputStats.size / 1024).toFixed(2)} KB`);
    console.log(`  输出大小: ${(outputStats.size / 1024).toFixed(2)} KB`);
    console.log(`  压缩率: ${compressionPercent}%`);
    console.log(`  格式: ${outputMetadata.format} (WebP: ${isWebp ? '✅' : '❌'})`);
    console.log(`  宽高比一致: ${aspectRatioMatches ? '✅' : '❌'}`);
    console.log(`  尺寸符合限制 (≤${maxWidthLimit}px): ${sizeLimitOk ? '✅' : '❌'}`);
    
    if (inputMetadata.width > maxWidthLimit || inputMetadata.height > maxWidthLimit) {
      const maxDimension = Math.max(inputMetadata.width, inputMetadata.height);
      const expectedMaxDimension = Math.max(outputMetadata.width, outputMetadata.height);
      console.log(`  最大边缩放: ${maxDimension}px → ${expectedMaxDimension}px (${maxWidthLimit}px限制)`);
    } else {
      console.log(`  图片小于限制尺寸，保持原比例`);
    }
    
    console.log('');
  }
  
  console.log('=== 验证完成 ===');
}

verifyResults().catch(console.error);
