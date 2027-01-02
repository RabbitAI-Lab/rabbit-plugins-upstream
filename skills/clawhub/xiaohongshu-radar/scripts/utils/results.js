/**
 * 结果数组只保留普通对象，避免 null / 字符串 / 数组元素进入信封。
 * @param {unknown} list
 * @returns {object[]}
 */
function keepObjectItems(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(
    (item) => item && typeof item === "object" && !Array.isArray(item),
  );
}

module.exports = {
  keepObjectItems,
};
