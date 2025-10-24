// API服务文件

const API_BASE_URL = 'http://localhost:8080/api';

// 存储和获取认证token
const getAuthToken = () => {
  return localStorage.getItem('auth_token');
};

const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('auth_token', token);
  } else {
    localStorage.removeItem('auth_token');
  }
};

// 创建带认证的请求头
const createAuthHeaders = (multipart = false) => {
  const headers = {};
  const token = getAuthToken();
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  // 对于非multipart请求，设置content-type
  if (!multipart) {
    headers['Content-Type'] = 'application/json';
  }
  
  return headers;
};

// 获取所有图片
export const fetchImages = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/images`, {
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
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
      headers: createAuthHeaders(true), // true表示multipart请求
      body: formData
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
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
      method: 'DELETE',
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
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
    const response = await fetch(`${API_BASE_URL}/images/${imageId}`, {
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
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

// 用户注册
export const registerUser = async (userData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: createAuthHeaders(),
      body: JSON.stringify(userData)
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '注册失败');
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('注册失败:', error);
    throw error;
  }
};

// 用户登录
export const loginUser = async (credentials) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: createAuthHeaders(),
      body: JSON.stringify(credentials)
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '登录失败');
    }
    const data = await response.json();
    // 保存token
    if (data.token) {
      setAuthToken(data.token);
    }
    return data;
  } catch (error) {
    console.error('登录失败:', error);
    throw error;
  }
};

// 退出登录
export const logoutUser = () => {
  setAuthToken(null);
};

// 检查用户是否已登录
export const isAuthenticated = () => {
  return !!getAuthToken();
};

// 获取图片活动记录
export const fetchImageActivities = async (imageId, limit = 10, offset = 0) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images/${imageId}/activities?limit=${limit}&offset=${offset}`, {
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '获取活动记录失败');
    }
    const data = await response.json();
    return data.data || [];
  } catch (error) {
    console.error('获取活动记录失败:', error);
    throw error;
  }
};

// 获取所有标签
export const fetchTags = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/tags`, {
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '获取标签失败');
    }
    const data = await response.json();
    return data.data || [];
  } catch (error) {
    console.error('获取标签失败:', error);
    throw error;
  }
};

// 更新图片
export const updateImage = async (imageId, imageData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images`, {
      method: 'PUT',
      headers: createAuthHeaders(),
      body: JSON.stringify({
        id: imageId,
        ...imageData
      })
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '更新图片失败');
    }
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('更新图片失败:', error);
    throw error;
  }
};