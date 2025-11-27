// 图片类型定义
export interface Image {
  id: number;
  title: string;
  description: string;
  url: string;
  thumbnailUrl?: string;
  createdAt: string;
  updatedAt: string;
  userID: number;
  Tags: Tag[];
}

// 标签类型定义
export interface Tag {
  id: number;
  name: string;
  createdAt: string;
  updatedAt: string;
}

// 用户类型定义
export interface User {
  id: number;
  username: string;
  email: string;
  display_name: string;
  is_admin: boolean;
  locked: boolean;
  created_at: string;
  updated_at: string;
}

export interface InvitationCode {
  id: number;
  code: string;
  is_used: boolean;
  created_at: string;
  used_at?: string;
}

export interface UserUpdateData {
  display_name: string;
  is_admin: boolean;
  locked: boolean;
}

// 分页信息类型定义
export interface Pagination {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// 图片活动记录类型定义
export interface ImageActivity {
  id: number;
  imageId: number;
  userId: number;
  username: string;
  action: string;
  details: string;
  createdAt: string;
}

// API响应类型定义
export interface ApiResponse<T> {
  data: T;
  pagination?: Pagination;
  error?: string;
}

// 搜索参数类型定义
export interface SearchParams {
  keyword: string;
  tag: string;
  page: number;
  pageSize: number;
}

// 上传图片请求类型定义
export interface UploadImageRequest {
  title: string;
  description: string;
  file: File;
  tags: string[];
}

// 更新图片请求类型定义
export interface UpdateImageRequest {
  title: string;
  description: string;
  tags: string[];
}

// 用户认证请求类型定义
export interface AuthRequest {
  username: string;
  password: string;
}

// 用户注册请求类型定义
export interface RegisterRequest extends AuthRequest {
  invitationCode: string;
}
