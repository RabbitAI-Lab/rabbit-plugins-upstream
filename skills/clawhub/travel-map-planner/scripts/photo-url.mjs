// 高德 POI 图片 URL 形态。纯函数，无网络，可单测。
// CDN 按请求尺寸裁剪，上限是源图原生分辨率。页面按 16:9 显示、内容宽最大 900 CSS px，
// retina 需要约 1800 物理像素，所以请求 1600×900；请求 728×400 会把 2016 宽的源图白扔掉。
export const PHOTO_Q = "operate=merge&w=1600&h=900&position=5";
export const photoUrl = (hash) => `https://store.is.autonavi.com/showpic/${hash}?${PHOTO_Q}`;  // hash 不含 ?，安全
export const hashOf = (url) => (url || "").split("/showpic/")[1]?.split("?")[0] || "";

// poiInfo 主图有两种形态：store.is.autonavi.com/showpic/<hash>，以及评论素材
// aos-comment.amap.com/<poiId>/comment/<file>.jpg。后者没有 hash，只按 hash 取图会让
// detail.json 与内容层骨架里完全没有 photo 字段（实测成都人民公园），Agent 因此拿不到
// 尺寸与候选，无法判断清晰度也无法换图。所以主图一律按 poiInfo 给的 URL 取。
export const mainUrlOf = (photo) => {
  const h = hashOf(photo);
  if (h) return photoUrl(h);
  return /^https?:\/\//.test(photo || "") ? photo : null;
};