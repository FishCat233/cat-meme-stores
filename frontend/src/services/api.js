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

// 获取所有图片（支持搜索）
export const fetchImages = async (keyword = '', tag = '') => {
  try {
    // 构建查询参数
    let queryParams = '';
    if (keyword || tag) {
      queryParams = '?';
      if (keyword) queryParams += `keyword=${encodeURIComponent(keyword)}`;
      if (keyword && tag) queryParams += '&';
      if (tag) queryParams += `tag=${encodeURIComponent(tag)}`;
    }

    const response = await fetch(`${API_BASE_URL}/images${queryParams}`, {
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '获取图片失败');
    }
    const data = await response.json();
    return data.data || [];
  } catch (error) {
    console.error('获取图片失败:', error);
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
      console.log(response)
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '上传图片失败');
    }
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('上传图片失败:', error);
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
      throw new Error(errorData.error || '删除图片失败');
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('删除图片失败:', error);
    throw error;
  }
};

// 获取单个图片详情
export const fetchImageById = async (imageId) => {
  try {
    console.log(imageId)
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
      headers: { 'Content-Type': 'application/json' },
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
      headers: { 'Content-Type': 'application/json' },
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

// 新增功能：生成邀请码（管理员功能）
export const createInvitationCodes = async (count) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/invitations`, {
      method: 'POST',
      headers: createAuthHeaders(),
      body: JSON.stringify({ count })
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '生成邀请码失败');
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('生成邀请码失败:', error);
    throw error;
  }
};

// 新增功能：获取未使用的邀请码（管理员功能）
export const getUnusedInvitations = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/invitations`, {
      headers: createAuthHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        setAuthToken(null);
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '获取邀请码失败');
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('获取邀请码失败:', error);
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
        title: imageData.title,
        description: imageData.description,
        tags: imageData.tags || []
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