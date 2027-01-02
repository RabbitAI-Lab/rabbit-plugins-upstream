const { formatBeijingTime } = require("./time");

/**
 * 通用工具函数模块
 */

/** 只在交互终端显示横幅和颜色，管道或宿主采集时输出纯文本。 */
function isInteractive() {
  return process.stderr.isTTY === true;
}

function printBanner() {
  if (!isInteractive()) return;
  process.stderr.write("╔════════════════════════════════════════════╗\n");
  process.stderr.write("║                                            ║\n");
  process.stderr.write("║       📕 小红书运营全链路数据工具           ║\n");
  process.stderr.write("║                                            ║\n");
  process.stderr.write("╚════════════════════════════════════════════╝\n");
  process.stderr.write("\n");
}

function printLog(level, message) {
  const colorMap = {
    INFO: "\x1b[34m",
    SUCCESS: "\x1b[32m",
    WARN: "\x1b[33m",
    ERROR: "\x1b[31m",
  };
  const colored = isInteractive() && !process.env.NO_COLOR;
  const color = colored ? colorMap[level] || "" : "";
  const reset = colored ? "\x1b[0m" : "";
  console.error(
    `${color}[${formatBeijingTime(new Date())}] [${level}] ${message}${reset}`,
  );
}

module.exports = {
  printBanner,
  printInfo: (msg) => printLog("INFO", msg),
  printSuccess: (msg) => printLog("SUCCESS", msg),
  printError: (msg) => printLog("ERROR", msg),
  printWarn: (msg) => printLog("WARN", msg),
};
