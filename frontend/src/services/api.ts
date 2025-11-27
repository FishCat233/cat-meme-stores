// API服务文件
import { Image, Tag, User, Pagination, ApiResponse, ImageActivity, UserUpdateData } from '../types';

const API_BASE_URL = 'http://localhost:8080/api';

// 创建请求头（不再包含认证信息，因为token将通过cookie自动发送）
const createHeaders = (multipart: boolean = false): Record<string, string> => {
  const headers: Record<string, string> = {};

  // 对于非multipart请求，设置content-type
  if (!multipart) {
    headers['Content-Type'] = 'application/json';
  }

  return headers;
};

// 清除认证状态（用于处理401错误和登出）
const clearAuth = (): void => {
  // 由于token存储在cookie中，前端无法直接删除HttpOnly的cookie
  // 这里可以进行其他清理工作，比如清除localStorage中的用户信息
  try {
    localStorage.removeItem('user_data');
  } catch (e) {
    console.error('清除认证状态失败:', e);
  }
};

// 兼容函数，确保所有401处理一致
const setAuthToken = (token: string | null): void => {
  if (!token) {
    clearAuth();
  }
};

// 获取所有图片（支持搜索和分页）
export const fetchImages = async (keyword: string = '', tag: string = '', page: number = 1, pageSize: number = 12): Promise<ApiResponse<Image[]>> => {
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

// 获取所有标签
export const fetchTags = async (): Promise<ApiResponse<Tag[]>> => {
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
    return {
      data: data.data || []
    };
  } catch (error) {
    console.error('获取标签失败:', error);
    throw error;
  }
};

// 上传新图片
export const uploadImage = async (formData: FormData): Promise<ApiResponse<Image>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/images`, {
      method: 'POST',
      credentials: 'include', // 包含cookies
      headers: createHeaders(true),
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
    return {
      data: data.data
    };
  } catch (error) {
    console.error('上传图片失败:', error);
    throw error;
  }
};

// 更新图片
export const updateImage = async (id: number, title: string, description: string, tags: string[]): Promise<ApiResponse<Image>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/images/${id}`, {
      method: 'PUT',
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify({ title, description, tags })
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
    return {
      data: data.data
    };
  } catch (error) {
    console.error('更新图片失败:', error);
    throw error;
  }
};

// 删除图片
export const deleteImage = async (id: number): Promise<ApiResponse<void>> => {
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
    return {
      data: data.data
    };
  } catch (error) {
    console.error('删除图片失败:', error);
    throw error;
  }
};

// 根据ID获取图片
export const fetchImageById = async (imageId: number): Promise<ApiResponse<Image>> => {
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
      throw new Error(errorData.error || '获取图片失败');
    }
    const data = await response.json();
    return {
      data: data.data
    };
  } catch (error) {
    console.error('获取图片失败:', error);
    throw error;
  }
};

// 用户注册
export const registerUser = async (userData: { username: string; password: string; invitationCode: string }): Promise<ApiResponse<User>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify(userData)
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '注册失败');
    }
    const data = await response.json();
    return {
      data: data.data
    };
  } catch (error) {
    console.error('注册失败:', error);
    throw error;
  }
};

// 用户登录
export const loginUser = async (credentials: { username: string; password: string }): Promise<ApiResponse<User>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      credentials: 'include', // 包含cookies
      headers: createHeaders(),
      body: JSON.stringify(credentials)
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '登录失败');
    }
    const data = await response.json();
    return {
      data: data.data
    };
  } catch (error) {
    console.error('登录失败:', error);
    throw error;
  }
};

// 用户登出
export const logoutUser = async (): Promise<ApiResponse<void>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || '登出失败');
    }
    clearAuth();
    const data = await response.json();
    return {
      data: data.data
    };
  } catch (error) {
    console.error('登出失败:', error);
    throw error;
  }
};

// 检查认证状态
export const isAuthenticated = async (): Promise<ApiResponse<boolean>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/status`, {
      credentials: 'include', // 包含cookies
      headers: createHeaders()
    });
    if (!response.ok) {
      clearAuth();
      return {
        data: false
      };
    }
    const data = await response.json();
    return {
      data: data.authenticated || false
    };
  } catch (error) {
    console.error('检查认证状态失败:', error);
    clearAuth();
    return {
      data: false
    };
  }
};

// 获取图片活动记录
export const fetchImageActivities = async (imageId: number, limit: number = 10, offset: number = 0): Promise<ApiResponse<ImageActivity[]>> => {
  try {
    const params = new URLSearchParams();
    params.append('limit', limit.toString());
    params.append('offset', offset.toString());

    const response = await fetch(`${API_BASE_URL}/images/${imageId}/activities?${params.toString()}`, {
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
    return {
      data: data.data || []
    };
  } catch (error) {
    console.error('获取活动记录失败:', error);
    throw error;
  }
};

// 创建邀请码
export const createInvitationCodes = async (count: number): Promise<ApiResponse<string[]>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/invitation-codes`, {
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
      throw new Error(errorData.error || '创建邀请码失败');
    }
    const data = await response.json();
    return {
      data: data.data || []
    };
  } catch (error) {
    console.error('创建邀请码失败:', error);
    throw error;
  }
};

// 获取未使用的邀请码
export const getUnusedInvitations = async (): Promise<ApiResponse<string[]>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/invitation-codes/unused`, {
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
    return {
      data: data.data || []
    };
  } catch (error) {
    console.error('获取邀请码失败:', error);
    throw error;
  }
};

// 获取用户列表
export const getUsers = async (page: number = 1, pageSize: number = 10): Promise<ApiResponse<User[]>> => {
  try {
    const params = new URLSearchParams();
    params.append('page', page.toString());
    params.append('pageSize', pageSize.toString());

    const response = await fetch(`${API_BASE_URL}/admin/users?${params.toString()}`, {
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
      data: data.data || [],
      pagination: data.pagination || {}
    };
  } catch (error) {
    console.error('获取用户列表失败:', error);
    throw error;
  }
};

// 更新用户信息
export const updateUser = async (userId: number, userData: UserUpdateData): Promise<ApiResponse<User>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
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
      throw new Error(errorData.error || '更新用户信息失败');
    }
    const data = await response.json();
    return {
      data: data.data
    };
  } catch (error) {
    console.error('更新用户信息失败:', error);
    throw error;
  }
};

// 删除用户
export const deleteUser = async (userId: number): Promise<ApiResponse<void>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/admin/users/${userId}`, {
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
    const data = await response.json();
    return {
      data: data.data
    };
  } catch (error) {
    console.error('删除用户失败:', error);
    throw error;
  }
};