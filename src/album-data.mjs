const storeName = "albums";
export const photoLimit = 24;
const byteLimit = 12 * 1024 * 1024;
const photoTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export function photoSelection(files, currentCount = 0) {
  if (currentCount + files.length > photoLimit) throw new Error(`每场最多放 ${photoLimit} 张照片。`);
  if (files.some((file) => !photoTypes.has(file.type) || !file.size || file.size > byteLimit)) {
    throw new Error("请选择 12 MB 以内的 JPG、PNG、WebP 或 AVIF。");
  }
  return files.map((file) => ({ id: crypto.randomUUID(), name: file.name, blob: file }));
}

function openAlbumDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("cube-practice-photos", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withAlbum(key, update) {
  const db = await openAlbumDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, update ? "readwrite" : "readonly");
      const store = transaction.objectStore(storeName);
      const request = store.get(key);
      let photos;
      request.onsuccess = () => {
        photos = request.result ?? [];
        if (!update) return;
        try {
          photos = update(photos);
          if (photos.length) store.put(photos, key);
          else store.delete(key);
        } catch (error) {
          reject(error);
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(photos);
      transaction.onabort = () => reject(transaction.error ?? new Error("相册无法保存。"));
    });
  } finally {
    db.close();
  }
}

export const readPhotos = (key) => withAlbum(key);
export const addPhotos = (key, files) => withAlbum(key, (current) => [...current, ...photoSelection(files, current.length)]);
export const removePhoto = (key, id) => withAlbum(key, (current) => current.filter((photo) => photo.id !== id));
