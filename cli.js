#!/usr/bin/env node

const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const { processAllImages } = require('./image-processor');

const argv = yargs(hideBin(process.argv))
  .command('process', '批量处理图片', {
    input: {
      alias: 'i',
      description: '输入目录路径',
      type: 'string',
      demandOption: true
    },
    output: {
      alias: 'o',
      description: '输出目录路径',
      type: 'string',
      demandOption: true
    },
    format: {
      alias: 'f',
      description: '目标格式 (webp 或 jpeg)',
      type: 'string',
      choices: ['webp', 'jpeg'],
      default: 'webp'
    },
    quality: {
      alias: 'q',
      description: '压缩质量 (1-100)',
      type: 'string',
      default: '80',
      coerce: (value) => {
        const numValue = parseFloat(value);
        if (isNaN(numValue)) {
          throw new Error('质量值必须是有效的数字');
        }
        const intValue = Math.round(numValue);
        if (intValue < 1 || intValue > 100) {
          throw new Error('质量值必须在 1-100 之间');
        }
        if (intValue !== numValue) {
          console.log(`  ℹ️  质量值已四舍五入为整数: ${numValue} → ${intValue}`);
        }
        return intValue;
      }
    },
    maxWidth: {
      alias: 'w',
      description: '最大宽度',
      type: 'number',
      default: null
    },
    maxHeight: {
      alias: 'H',
      description: '最大高度',
      type: 'number',
      default: null
    }
  })
  .example('$0 process --input ./images --output ./output --format webp --quality 75 --maxWidth 800', '处理图片，最大宽度800，质量75，转换为WebP')
  .example('$0 process -i ./images -o ./output -f jpeg -q 85 --maxHeight 600', '处理图片，最大高度600，质量85，转换为JPEG')
  .help()
  .argv;

async function main() {
  if (argv._[0] === 'process') {
    const { input, output, format, quality, maxWidth, maxHeight } = argv;
    
    console.log('=== 图片批量处理工具 ===');
    console.log(`输入目录: ${input}`);
    console.log(`输出目录: ${output}`);
    console.log(`目标格式: ${format}`);
    console.log(`压缩质量: ${quality}`);
    if (maxWidth) console.log(`最大宽度: ${maxWidth}`);
    if (maxHeight) console.log(`最大高度: ${maxHeight}`);
    console.log('');
    
    try {
      const results = await processAllImages(input, output, {
        format,
        quality,
        maxWidth,
        maxHeight
      });
      
      console.log('');
      console.log('=== 处理完成 ===');
      console.log(`成功处理 ${results.length} 张图片`);
      
      if (results.length > 0) {
        let totalOriginalSize = 0;
        let totalCompressedSize = 0;
        
        results.forEach(result => {
          totalOriginalSize += result.input.size;
          totalCompressedSize += result.output.size;
        });
        
        const totalCompressionPercent = ((1 - totalCompressedSize / totalOriginalSize) * 100).toFixed(2);
        
        console.log(`总原始大小: ${(totalOriginalSize / 1024 / 1024).toFixed(2)} MB`);
        console.log(`总压缩大小: ${(totalCompressedSize / 1024 / 1024).toFixed(2)} MB`);
        console.log(`总体压缩率: ${totalCompressionPercent}%`);
      }
      
    } catch (error) {
      console.error('处理过程中出错:', error.message);
      process.exit(1);
    }
  }
}

main();
