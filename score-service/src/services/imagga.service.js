const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");


const BASE_URL = "https://api.imagga.com/v2";

function auth() {
  return {
    username: process.env.IMAGGA_API_KEY,
    password: process.env.IMAGGA_API_SECRET,
  };
}

async function uploadImage(filePath) {
  const form = new FormData();
  form.append("image", fs.createReadStream(filePath));
  const res = await axios.post(`${BASE_URL}/uploads`, form, {
    auth: auth(),
    headers: form.getHeaders(),
  });
  return res.data.result.upload_id;
}

async function getTagsForUpload(uploadId) {
  const res = await axios.get(`${BASE_URL}/tags`, {
    auth: auth(),
    params: { image_upload_id: uploadId },
  });
  return res.data.result.tags; // [{ tag: { en: "..." }, confidence: 0-100 }]
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Compare two images by analysing their tags and computing cosine-like similarity.
 * Returns a percentage 0-100.
 */
async function compareImages(targetPath, submissionPath) {
  const targetUploadId = await uploadImage(targetPath);
  await sleep(2000);
  const submissionUploadId = await uploadImage(submissionPath);

  const targetTags = await getTagsForUpload(targetUploadId);
  const submissionTags = await getTagsForUpload(submissionUploadId);

  const targetMap = new Map(targetTags.map((t) => [t.tag.en, t.confidence]));
  const submissionMap = new Map(submissionTags.map((t) => [t.tag.en, t.confidence]));

  const allLabels = new Set([...targetMap.keys(), ...submissionMap.keys()]);

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const label of allLabels) {
    const a = targetMap.get(label) || 0;
    const b = submissionMap.get(label) || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }

  if (magA === 0 || magB === 0) return 0;

  const cosine = dot / (Math.sqrt(magA) * Math.sqrt(magB));
  return Math.round(cosine * 100);
}

module.exports = { compareImages };
