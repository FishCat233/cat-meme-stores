// API服务文件

const API_BASE_URL = 'http://localhost:8080/api';

// 创建请求头（不再包含认证信息，因为token将通过cookie自动发送）
const createHeaders = (multipart = false) => {
  const headers = {};

  // 对于非multipart请求，设置content-type
  if (!multipart) {
    headers['Content-Type'] = 'application/json';
  }

  return headers;
};

// 清除认证状态（用于处理401错误和登出）
const clearAuth = () => {
  // 由于token存储在cookie中，前端无法直接删除HttpOnly的cookie
  // 这里可以进行其他清理工作，比如清除localStorage中的用户信息
  try {
    localStorage.removeItem('user_data');
  } catch (e) {
    console.error('清除认证状态失败:', e);
  }
};

// 兼容函数，确保所有401处理一致
const setAuthToken = (token) => {
  if (!token) {
    clearAuth();
  }
};

// 获取所有图片（支持搜索和分页）
export const fetchImages = async (keyword = '', tag = '', page = 1, pageSize = 12) => {
  try {
    // 构建查询参数
    const params = new URLSearchParams();
    if (keyword) params.append('keyword', keyword);
    if (tag) params.append('tag', tag);
    params.append('page', page.toString());
    params.append('pageSize', pageSize.toString());

    const queryParams = params.toString() ? `?${params.toString()}` : '';

    const response = await fetch(`${API_BASE_URL}/images${queryParams}`, {
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '获取图片失败');
    }
    const data = await response.json();
    // 返回完整响应，包括分页信息
    return {
      data: data.data || [],
      pagination: data.pagination || {}
    };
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
      credentials: 'include', // 包含cookies
      headers: createHeaders(true), // true表示multipart请求
      body: formData
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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

// 更新图片信息
export const updateImage = async (id, title, description, tags) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images`, {
      method: 'PUT',
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify({
        id,
        title,
        description,
        tags
      })
    });

    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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

// 删除图片
export const deleteImage = async (id) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images/${id}`, {
      method: 'DELETE',
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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
    const response = await fetch(`${API_BASE_URL}/images/${imageId}`, {
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify(userData)
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
        throw new Error('登录已过期，请重新登录');
      }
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
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify(credentials)
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '登录失败');
    }
    const data = await response.json();
    // 不再存储token，因为token已在cookie中设置
    return data;
  } catch (error) {
    console.error('登录失败:', error);
    throw error;
  }
};

// 退出登录
export const logoutUser = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });

    if (!response.ok) {
      // 即使登出请求失败，也要清除本地认证状态
      clearAuth();
      throw new Error('登出失败');
    }

    clearAuth(); // 清除认证状态
    return true;
  } catch (error) {
    console.error('登出失败:', error);
    throw error;
  }
};

// 检查用户是否已登录
export const isAuthenticated = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/status`, {
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    return response.ok;
  } catch (error) {
    console.error('认证检查失败:', error);
    return false;
  }
};

// 获取图片活动记录
export const fetchImageActivities = async (imageId, limit = 10, offset = 0) => {
  try {
    const response = await fetch(`${API_BASE_URL}/images/${imageId}/activities?limit=${limit}&offset=${offset}`, {
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify({ count })
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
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

// 新增功能：获取用户列表（管理员功能）
export const getUsers = async (page = 1, pageSize = 10) => {
  try {
    const params = new URLSearchParams();
    params.append('page', page.toString());
    params.append('pageSize', pageSize.toString());

    const response = await fetch(`${API_BASE_URL}/auth/users?${params.toString()}`, {
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '获取用户列表失败');
    }
    const data = await response.json();
    return {
        users: data.data || [],
        pagination: {
          current: data.page || 1,
          pageSize: data.page_size || 10,
          total: data.total || 0,
          totalPages: data.total_pages || 1
        }
      };
  } catch (error) {
    console.error('获取用户列表失败:', error);
    throw error;
  }
};

// 新增功能：更新用户信息（管理员功能）
export const updateUser = async (userId, userData) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/users/${userId}`, {
      method: 'PUT',
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify(userData)
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '更新用户失败');
    }
    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('更新用户失败:', error);
    throw error;
  }
};

// 新增功能：删除用户（管理员功能）
export const deleteUser = async (userId) => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/users/${userId}`, {
      method: 'DELETE',
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      // 处理认证错误
      if (response.status === 401) {
        clearAuth();
        throw new Error('登录已过期，请重新登录');
      }
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '删除用户失败');
    }
    return await response.json();
  } catch (error) {
    console.error('删除用户失败:', error);
    throw error;
  }
};
