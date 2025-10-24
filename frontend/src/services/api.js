// API服务文件

const API_BASE_URL = 'http://localhost:8080/api';

// 获取所有图片
export const fetchImages = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/images`);
    if (!response.ok) {
      throw new Error('Failed to fetch images');
    }
    const data = await response.json();
    return data.data || [];
  } catch (error) {
    console.error('Error fetching images:', error);
    throw error;
  }
};

// 上传新图片
export const uploadImage = async (formData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images`, {
      method: 'POST',
      // 不设置Content-Type，让浏览器自动设置multipart/form-data边界
      body: formData
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to upload image');
    }
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('Error uploading image:', error);
    throw error;
  }
};

// 删除图片
export const deleteImage = async (id) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images/${id}`, {
      method: 'DELETE'
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to delete image');
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error deleting image:', error);
    throw error;
  }
};

// 获取单个图片详情
export const fetchImageById = async (imageId) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images/${imageId}`);
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to fetch image');
    }
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('Error fetching image by id:', error);
    throw error;
  }
};