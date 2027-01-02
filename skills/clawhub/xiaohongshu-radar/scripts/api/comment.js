/**
 * 小红书评论模块
 */
const constants = require("../config/constants");
const { requestApi, pollTaskResult } = require("../utils/request");
const { pickCost, requireTaskId } = require("../utils/cost");
const { SkillError } = require("../utils/errors");
const { keepObjectItems } = require("../utils/results");

function commentBody(url, expiredAt, limit) {
  const data = { url, limit };
  if (expiredAt !== undefined) data.expired_at = expiredAt;
  return data;
}

/**
 * 创建小红书评论任务。expiredAt 未传时由命令先换成时间点再调用。
 * @returns {Promise<string>} Create 成功时的任务 uuid
 */
async function createCommentTask(token, url, expiredAt, limit) {
  const response = await requestApi(
    "POST",
    "/api/xiaohongshu/comment/url",
    { _: Date.now() },
    commentBody(url, expiredAt, limit),
    token,
    constants.CREATE_MAX_ATTEMPTS,
    "创建任务",
  );
  return requireTaskId(response);
}

/**
 * 评论数组只保留对象；回复列表同样去掉非对象元素。
 * @param {Array} data
 * @returns {object[]}
 */
function processCommentResults(data) {
  return keepObjectItems(data).map((item) => {
    if (!Array.isArray(item.sub_comments)) return item;
    return { ...item, sub_comments: keepObjectItems(item.sub_comments) };
  });
}

/**
 * 按任务 id 获取评论结果。
 * @param {string} token
 * @param {string} taskId
 * @returns {Promise<{ results: Array, cost?: number }>}
 */
async function getCommentTask(token, taskId) {
  const response = await pollTaskResult(
    "/api/xiaohongshu/comment/info",
    { id: taskId },
    token,
    "查询任务",
  );
  const cost = pickCost(response);
  if (response.data == null) return { results: [], cost };
  if (!Array.isArray(response.data)) {
    throw new SkillError("API_ERROR", "评论结果格式错误: data 不是数组", true);
  }
  return { results: processCommentResults(response.data), cost };
}

module.exports = {
  createCommentTask,
  getCommentTask,
  processCommentResults,
};
