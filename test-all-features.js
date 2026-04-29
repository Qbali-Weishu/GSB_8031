const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);
const sharp = require('sharp');

const testImagesDir = path.join(__dirname, 'test-images');

function cleanOutputDir(dir) {
  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
      const filePath = path.join(dir, file);
      fs.unlinkSync(filePath);
    });
  } else {
    fs.mkdirSync(dir, { recursive: true });
  }
}

async function runCommand(command) {
  console.log(`\n>>> 执行命令: ${command}`);
  console.log('');
  try {
    const { stdout, stderr } = await execPromise(command, { cwd: __dirname });
    if (stdout) console.log(stdout);
    if (stderr) console.log(stderr);
    return { success: true };
  } catch (error) {
    console.error(`命令执行失败: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function verifyImageDimensions(outputDir, expectedRules) {
  console.log('\n=== 验证输出图片尺寸 ===');
  
  const outputFiles = fs.readdirSync(outputDir);
  
  for (const expected of expectedRules) {
    const matchingFiles = outputFiles.filter(f => f.startsWith(expected.baseName));
    
    if (matchingFiles.length === 0) {
      console.log(`❌ 未找到预期的输出文件: ${expected.baseName}`);
      continue;
    }
    
    for (const fileName of matchingFiles) {
      const filePath = path.join(outputDir, fileName);
      const metadata = await sharp(filePath).metadata();
      const stats = fs.statSync(filePath);
      
      console.log(`\n📄 ${fileName}:`);
      console.log(`  输出尺寸: ${metadata.width}x${metadata.height}`);
      console.log(`  文件大小: ${(stats.size / 1024).toFixed(2)} KB`);
      
      if (expected.maxWidth && metadata.width > expected.maxWidth) {
        console.log(`  ❌ 宽度超出限制: 预期最大 ${expected.maxWidth}, 实际 ${metadata.width}`);
      } else if (expected.maxWidth) {
        console.log(`  ✅ 宽度符合限制 (≤${expected.maxWidth})`);
      }
      
      if (expected.maxHeight && metadata.height > expected.maxHeight) {
        console.log(`  ❌ 高度超出限制: 预期最大 ${expected.maxHeight}, 实际 ${metadata.height}`);
      } else if (expected.maxHeight) {
        console.log(`  ✅ 高度符合限制 (≤${expected.maxHeight})`);
      }
      
      if (expected.aspectRatio) {
        const actualRatio = metadata.width / metadata.height;
        if (Math.abs(actualRatio - expected.aspectRatio) > 0.01) {
          console.log(`  ❌ 宽高比变化: 预期约 ${expected.aspectRatio.toFixed(2)}, 实际 ${actualRatio.toFixed(2)}`);
        } else {
          console.log(`  ✅ 宽高比保持不变 (约 ${expected.aspectRatio.toFixed(2)})`);
        }
      }
    }
  }
}

async function testAllFeatures() {
  console.log('='.repeat(60));
  console.log('   批量图片处理工具 - 综合功能测试');
  console.log('='.repeat(60));
  
  // 测试1: 仅限制宽度 (maxWidth 只限制宽度)
  console.log('\n' + '='.repeat(60));
  console.log('测试1: 仅限制宽度 (maxWidth = 800)');
  console.log('预期: 宽度 > 800 的图片会被缩放到宽度800，高度按比例');
  console.log('      宽度 ≤ 800 的图片保持原尺寸');
  console.log('='.repeat(60));
  
  const output1 = path.join(__dirname, 'test-output-width-only');
  cleanOutputDir(output1);
  
  await runCommand(
    `node cli.js process --input "${testImagesDir}" --output "${output1}" ` +
    `--format webp --quality 75 --maxWidth 800`
  );
  
  await verifyImageDimensions(output1, [
    { baseName: 'large-landscape', maxWidth: 800, aspectRatio: 1920/1080 },
    { baseName: 'large-portrait', maxWidth: 800, aspectRatio: 1080/1920 },
    { baseName: 'medium-image', maxWidth: 800, aspectRatio: 1200/800 },
    { baseName: 'square-image', maxWidth: 800, aspectRatio: 1 },
    { baseName: 'small-image', maxWidth: 800, aspectRatio: 600/400 },
  ]);
  
  // 测试2: 仅限制高度 (maxHeight 只限制高度)
  console.log('\n' + '='.repeat(60));
  console.log('测试2: 仅限制高度 (maxHeight = 600)');
  console.log('预期: 高度 > 600 的图片会被缩放到高度600，宽度按比例');
  console.log('      高度 ≤ 600 的图片保持原尺寸');
  console.log('='.repeat(60));
  
  const output2 = path.join(__dirname, 'test-output-height-only');
  cleanOutputDir(output2);
  
  await runCommand(
    `node cli.js process --input "${testImagesDir}" --output "${output2}" ` +
    `--format webp --quality 75 --maxHeight 600`
  );
  
  await verifyImageDimensions(output2, [
    { baseName: 'large-landscape', maxHeight: 600, aspectRatio: 1920/1080 },
    { baseName: 'large-portrait', maxHeight: 600, aspectRatio: 1080/1920 },
    { baseName: 'medium-image', maxHeight: 600, aspectRatio: 1200/800 },
    { baseName: 'square-image', maxHeight: 600, aspectRatio: 1 },
  ]);
  
  // 测试3: 同时限制宽高
  console.log('\n' + '='.repeat(60));
  console.log('测试3: 同时限制宽高 (maxWidth = 800, maxHeight = 600)');
  console.log('预期: 同时考虑宽高限制，取更严格的限制（即需要缩得更小的那个）');
  console.log('      例如：横向大图1920x1080，宽度限制800会缩到800x450（符合高度限制）');
  console.log('      纵向大图1080x1920，高度限制600会缩到338x600（符合宽度限制）');
  console.log('='.repeat(60));
  
  const output3 = path.join(__dirname, 'test-output-both');
  cleanOutputDir(output3);
  
  await runCommand(
    `node cli.js process --input "${testImagesDir}" --output "${output3}" ` +
    `--format webp --quality 75 --maxWidth 800 --maxHeight 600`
  );
  
  await verifyImageDimensions(output3, [
    { baseName: 'large-landscape', maxWidth: 800, maxHeight: 600, aspectRatio: 1920/1080 },
    { baseName: 'large-portrait', maxWidth: 800, maxHeight: 600, aspectRatio: 1080/1920 },
    { baseName: 'square-image', maxWidth: 800, maxHeight: 600, aspectRatio: 1 },
  ]);
  
  // 测试4: 质量参数非整数
  console.log('\n' + '='.repeat(60));
  console.log('测试4: 质量参数非整数 (quality = 75.6)');
  console.log('预期: 非整数质量值会被四舍五入为整数，并显示提示');
  console.log('='.repeat(60));
  
  const output4 = path.join(__dirname, 'test-output-quality-round');
  cleanOutputDir(output4);
  
  await runCommand(
    `node cli.js process --input "${testImagesDir}" --output "${output4}" ` +
    `--format webp --quality 75.6`
  );
  
  // 测试5: 文件名冲突
  console.log('\n' + '='.repeat(60));
  console.log('测试5: 文件名冲突 (conflict-test.jpg 和 conflict-test.png)');
  console.log('预期: 同名不同后缀的图片转换为相同格式时，不会覆盖，会添加序号');
  console.log('='.repeat(60));
  
  const output5 = path.join(__dirname, 'test-output-conflict');
  cleanOutputDir(output5);
  
  await runCommand(
    `node cli.js process --input "${testImagesDir}" --output "${output5}" ` +
    `--format webp --quality 75`
  );
  
  // 检查冲突处理结果
  const output5Files = fs.readdirSync(output5);
  const conflictFiles = output5Files.filter(f => f.startsWith('conflict-test'));
  
  console.log('\n--- 文件名冲突检查结果 ---');
  console.log(`找到冲突相关文件: ${conflictFiles.length} 个`);
  conflictFiles.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  
  if (conflictFiles.length >= 2) {
    console.log('✅ 文件名冲突处理成功: 多个文件已通过序号区分');
  } else {
    console.log('⚠️  可能需要更多同名不同后缀的图片来触发冲突');
  }
  
  // 总结
  console.log('\n' + '='.repeat(60));
  console.log('   所有测试完成');
  console.log('='.repeat(60));
  console.log('\n测试输出目录:');
  console.log(`  仅宽度限制: ${output1}`);
  console.log(`  仅高度限制: ${output2}`);
  console.log(`  宽高同时限制: ${output3}`);
  console.log(`  质量参数四舍五入: ${output4}`);
  console.log(`  文件名冲突: ${output5}`);
}

testAllFeatures().catch(console.error);
