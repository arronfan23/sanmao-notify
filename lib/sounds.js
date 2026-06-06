/**
 * sounds.js — 声音管理
 *
 * 管理通知声音的播放与控制。支持:
 *   - 默认内置声音
 *   - 自定义声音文件
 *   - 开关控制
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { PLATFORM, soundCommand } = require('./platform');
const { readConfig, writeConfig } = require('./config');

/** 默认声音文件路径 */
function defaultSoundFile() {
  return path.resolve(__dirname, '..', 'sounds', 'default.mp3');
}

/** 获取当前配置的声音文件 */
function getSoundFile() {
  const config = readConfig();
  if (config.sound.file && fs.existsSync(config.sound.file)) {
    return config.sound.file;
  }
  // 回退到默认声音
  const defaultFile = defaultSoundFile();
  if (fs.existsSync(defaultFile)) {
    return defaultFile;
  }
  return null;
}

/** 检查声音是否启用 */
function isSoundEnabled() {
  const config = readConfig();
  return config.sound.enabled === true;
}

/** 启用声音 */
function enableSound() {
  writeConfig({ sound: { enabled: true } });
}

/** 禁用声音 */
function disableSound() {
  writeConfig({ sound: { enabled: false } });
}

/** 切换声音开关 */
function toggleSound() {
  const config = readConfig();
  const newState = !config.sound.enabled;
  writeConfig({ sound: { enabled: newState } });
  return newState;
}

/** 设置自定义声音文件 */
function setSoundFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`声音文件不存在: ${filePath}`);
  }
  // 验证文件格式
  const ext = path.extname(filePath).toLowerCase();
  const supported = ['.mp3', '.wav', '.ogg', '.aiff', '.m4a'];
  if (!supported.includes(ext)) {
    throw new Error(`不支持的声音格式: ${ext}。支持的格式: ${supported.join(', ')}`);
  }
  writeConfig({ sound: { file: filePath, enabled: true } });
}

/** 重置为默认声音 */
function resetSound() {
  writeConfig({ sound: { file: null, enabled: false } });
}

/** 播放声音 */
function playSound(filePath) {
  if (!filePath) {
    const sf = getSoundFile();
    if (!sf) return;
    filePath = sf;
  }

  try {
    const cmd = soundCommand(filePath);
    execSync(cmd, { stdio: 'ignore', timeout: 10000 });
  } catch (_) {
    // 声音播放失败不阻塞
  }
}

/** 生成默认声音文件（空文件占位） */
function createDefaultSound() {
  const soundsDir = path.resolve(__dirname, '..', 'sounds');
  if (!fs.existsSync(soundsDir)) {
    fs.mkdirSync(soundsDir, { recursive: true });
  }

  const defaultSound = defaultSoundFile();
  if (!fs.existsSync(defaultSound)) {
    // 创建一个极小的有效 MP3 文件 (静音帧)
    // 这是一个有效的 MPEG-1 Layer 3 帧头 + 静音数据
    const silentMp3 = Buffer.from([
      0xFF, 0xFB, 0x90, 0x00, // MPEG1 Layer3 128kbps 44100Hz stereo frame header
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, // 最小化静音数据
    ]);
    fs.writeFileSync(defaultSound, silentMp3);
  }
}

module.exports = {
  defaultSoundFile,
  getSoundFile,
  isSoundEnabled,
  enableSound,
  disableSound,
  toggleSound,
  setSoundFile,
  resetSound,
  playSound,
  createDefaultSound
};
