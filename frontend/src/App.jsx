import React, { useState, useEffect } from 'react';
import './App.css';
import ImageGrid from './components/ImageGrid';
import ImageUploadDialog from './components/ImageUploadDialog';
import ImageUpdateDialog from './components/ImageUpdateDialog';
import AuthDialog from './components/AuthDialog';
import AdminDashboard from './components/AdminDashboard';
import { fetchImages, deleteImage, updateImage, logoutUser } from './services/api';
import { Box, Button, Container, Typography, AppBar, Toolbar, Avatar, Tooltip, Snackbar, Alert, TextField, Input, CircularProgress } from '@mui/material';

function App() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState('success');
  const [adminDialogOpen, setAdminDialogOpen] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  // 分页相关状态
  const [currentPage, setCurrentPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  // 更新图片相关状态
  const [updateDialogOpen, setUpdateDialogOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  // 初始化时检查用户认证状态
  useEffect(() => {
    const initAuth = async () => {
      await checkAuthentication();
    };
    initAuth();
  }, []);

  // 认证状态检查后加载图片
  useEffect(() => {
    if (!authLoading) {
      loadImages();
    }
  }, [authLoading]);

  const checkAuthentication = async () => {
    try {
      // 对于cookie鉴权，我们需要发送请求到服务器验证认证状态
      // 这里调用isAuthenticated API，它会自动携带cookie进行验证
      const response = await fetch('http://localhost:8080/api/auth/status', {
        method: 'GET',
        credentials: 'include', // 确保包含cookie
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        // 认证成功，获取用户信息
        const data = await response.json();
        if (data.authenticated && data.user) {
          setUser(data.user);
          setIsAuthenticated(true);
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
      } else {
        // 认证失败
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch (err) {
      // 请求失败，视为未认证状态
      console.error('检查认证状态失败:', err);
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setAuthLoading(false);
    }
  };

  const loadImages = async (keyword = '', tag = '', page = 1, append = false) => {
    if (authLoading) return;

    const isLoadingMore = append;
    if (isLoadingMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await fetchImages(keyword, tag, page, 12); // 每页12张图片

      // 更新分页信息
      if (data.pagination) {
        setCurrentPage(data.pagination.current_page);
        setHasNextPage(data.pagination.has_next);
        setTotalPages(data.pagination.total_pages);
        setTotalItems(data.pagination.total_items);
      }

      // 如果是加载更多，则追加到现有图片中
      if (append) {
        setImages(prev => [...prev, ...data.data]);
      } else {
        setImages(data.data);
        // 重置页码
        setCurrentPage(1);
      }
    } catch (error) {
      console.error('加载图片失败:', error);
      if (!isLoadingMore) {
        showSnackbar('加载图片失败', 'error');
        // 使用模拟数据作为后备
        setImages([
          {
            id: 1,
            filename: 'cat-meme-1.jpg',
            filepath: '/uploads/sample1.jpg',
            title: '可爱猫咪',
            description: '这是一只非常可爱的猫咪',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          },
          {
            id: 2,
            filename: 'cat-meme-2.jpg',
            filepath: '/uploads/sample2.jpg',
            title: '搞笑猫咪',
            description: '这只猫咪看起来很搞笑',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }
        ]);
      }
    } finally {
      if (isLoadingMore) {
        setLoadingMore(false);
      } else {
        setLoading(false);
      }
    }
  };

  // 加载更多图片
  const loadMoreImages = async () => {
    if (hasNextPage && !loadingMore) {
      await loadImages(searchKeyword, '', currentPage + 1, true);
    }
  };

  // 监听滚动事件，实现自动懒加载
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight || document.body.scrollHeight;
      const clientHeight = document.documentElement.clientHeight || window.innerHeight;

      // 当滚动到页面底部附近时加载更多
      if (scrollTop + clientHeight >= scrollHeight - 300 && hasNextPage && !loadingMore) {
        loadMoreImages();
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasNextPage, loadingMore, currentPage, searchKeyword]);

  const handleSearch = async (event) => {
    // 按Enter键搜索
    if (event.key === 'Enter') {
      await performSearch();
    }
  };

  const performSearch = async () => {
    setSearchLoading(true);
    try {
      // 搜索时重置页码，从第一页开始
      await loadImages(searchKeyword, '', 1, false);
    } finally {
      setSearchLoading(false);
    }
  };

  // 显示通知
  const showSnackbar = (message, severity = 'success') => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  // 处理上传对话框关闭
  const handleCloseUploadDialog = () => {
    setUploadDialogOpen(false);
  };

  // 处理上传成功
  const handleUploadSuccess = (newImage) => {
    setImages(prevImages => [newImage, ...prevImages]);
    showSnackbar('图片上传成功');
    setUploadDialogOpen(false);
  };

  // 处理删除图片
  const handleDeleteImage = async (imageId) => {
    try {
      if (!isAuthenticated) {
        setAuthDialogOpen(true);
        return;
      }

      await deleteImage(imageId);
      setImages(images.filter(img => img.id !== imageId));
      showSnackbar('图片删除成功');
    } catch (err) {
      if (err.message === '未认证') {
        setAuthDialogOpen(true);
      } else {
        showSnackbar('删除图片失败', 'error');
        console.error('删除图片失败:', err);
      }
    }
  };

  const handleUpdateImage = (image) => {
    setSelectedImage(image);
    setUpdateDialogOpen(true);
  };

  const handleImageUpdateSuccess = (updatedImage) => {
    // 更新成功后，更新列表中的图片
    setImages(prevImages => prevImages.map(img => 
      img.id === updatedImage.id ? updatedImage : img
    ));
    showSnackbar('图片更新成功');
    setUpdateDialogOpen(false);
  };

  // 处理认证成功
  const handleAuthSuccess = (data) => {
    setUser(data.user);
    setIsAuthenticated(true);
    // 使用cookie鉴权后，用户信息不再存储在localStorage
    setError('');
    showSnackbar('登录成功');
    // 认证成功后刷新图片列表
    loadImages();
  };

  // 处理登出
  const handleLogout = async () => {
    try {
      await logoutUser();
      // Cookie 鉴权下无需手动清理 localStorage，后端会清除 cookie
      setUser(null);
      setIsAuthenticated(false);
      showSnackbar('已成功登出');
      // 登出后刷新图片列表
      loadImages();
    } catch (err) {
      console.error('登出失败:', err);
      showSnackbar('登出失败', 'error');
    }
  };

  const handleAdminDashboard = () => {
    setAdminDialogOpen(true);
  };

  return (
    <div className="App">
      <AppBar position="fixed" sx={{ width: '100%' }}>
        <Toolbar sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {/* 左侧：标题 */}
          {/* [TODO] 点击返回主页 */}
          <Typography variant="h6" component="div">
            CatMemeRepo
          </Typography>

          {/* 中间：搜索框 */}
          <Box sx={{ flexGrow: 1, maxWidth: 600, mx: 2, display: 'flex', alignItems: 'center' }}>
            <TextField
              fullWidth
              placeholder="搜索图片..."
              variant="outlined"
              size="small"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onKeyUp={handleSearch}
              slotProps={{
                input: {
                  endAdornment: (
                    <Button
                      variant="text"
                      color="secondary"
                      onClick={performSearch}
                      disabled={searchLoading}
                      sx={{
                        color: 'white',
                        minWidth: '60px',
                        padding: '8px',
                      }}
                    >
                      {searchLoading ? '搜索中...' : '搜索'}
                    </Button>
                  ),
                }
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  bgcolor: 'rgba(255, 255, 255, 0.15)',
                  '& fieldset': {
                    borderColor: 'rgba(255, 255, 255, 0.3)',
                  },
                  '&:hover fieldset': {
                    borderColor: 'rgba(255, 255, 255, 0.5)',
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: 'white',
                  },
                  '& .MuiInputBase-input': {
                    color: 'white',
                  },
                },
                '& .MuiInputLabel-root': {
                  color: 'rgba(255, 255, 255, 0.7)',
                },
              }}
            />
          </Box>

          {/* 右侧：操作按钮 */}
          {isAuthenticated ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {user?.is_admin && (
                <Button color="inherit" onClick={handleAdminDashboard}>
                  管理控制台
                </Button>
              )}
              <Tooltip title={user?.display_name || user?.username}>
                <Avatar sx={{ bgcolor: '#1976d2' }}>
                  {(user?.display_name || user?.username || '?').charAt(0)}
                </Avatar>
              </Tooltip>
              <Button
                variant="contained"
                color="primary"
                onClick={() => setUploadDialogOpen(true)}
                sx={{ bgcolor: 'rgba(255, 255, 255, 0.2)' }}
              >
                添加图片
              </Button>
              <Button
                color="inherit"
                onClick={handleLogout}
                sx={{ color: 'white' }}
              >
                登出
              </Button>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button
                variant="contained"
                color="primary"
                onClick={() => setAuthDialogOpen(true)}
                sx={{ bgcolor: 'rgba(255, 255, 255, 0.2)' }}
              >
                登录/注册
              </Button>
            </Box>
          )}
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            哈基米画廊
          </Typography>
          <Typography variant="body1" color="text.secondary">
            上传、管理和浏览您的哈基米迷因
          </Typography>
        </Box>

        {error && (
          <Typography color="error" sx={{ mb: 2 }}>
            {error}
          </Typography>
        )}

        <ImageGrid
          images={images}
          loading={loading}
          onDelete={handleDeleteImage}
          onImageUpdate={handleUpdateImage}
          isAuthenticated={isAuthenticated}
          user={user}
        />

        {/* 加载更多按钮和加载状态 */}
        <Box sx={{ mt: 4, textAlign: 'center', pb: 4 }}>
          {loadingMore && (
            <CircularProgress sx={{ mb: 2 }} />
          )}
          {hasNextPage && !loadingMore && (
            <Button
              variant="contained"
              onClick={loadMoreImages}
              sx={{
                bgcolor: '#1976d2',
                '&:hover': { bgcolor: '#1565c0' }
              }}
            >
              加载更多 ({currentPage}/{totalPages})
            </Button>
          )}
          {!hasNextPage && images.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              已显示全部 {totalItems} 张图片
            </Typography>
          )}
        </Box>
      </Container>

      {/* 上传对话框 */}
      <ImageUploadDialog
        open={uploadDialogOpen}
        onClose={handleCloseUploadDialog}
        onUploadSuccess={handleUploadSuccess}
        isAuthenticated={isAuthenticated}
        onRequireAuth={() => setAuthDialogOpen(true)}
      />
      <AuthDialog
        open={authDialogOpen}
        onClose={() => setAuthDialogOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />
      <ImageUpdateDialog
        open={updateDialogOpen}
        onClose={() => setUpdateDialogOpen(false)}
        image={selectedImage}
        onUpdateSuccess={handleImageUpdateSuccess}
      />
      <AdminDashboard
        open={adminDialogOpen}
        onClose={() => setAdminDialogOpen(false)}
        user={user}
      />
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={snackbarSeverity}
          sx={{ width: '100%' }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </div>
  );
}

export default App;
