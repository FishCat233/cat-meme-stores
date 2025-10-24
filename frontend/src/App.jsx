import React, { useState, useEffect } from 'react';
import { AppBar, Toolbar, Typography, Button, Container, Box, Snackbar, Alert } from '@mui/material';
import { Add } from '@mui/icons-material';
import ImageGrid from './components/ImageGrid';
import ImageUploadDialog from './components/ImageUploadDialog';
import { fetchImages } from './services/api';
import './App.css';

function App() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState('success');

  // 加载图片数据
  const loadImages = async () => {
    setLoading(true);
    try {
      const data = await fetchImages();
      setImages(data);
    } catch (error) {
      console.error('加载图片失败:', error);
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
    } finally {
      setLoading(false);
    }
  };

  // 显示通知
  const showSnackbar = (message, severity = 'success') => {
    setSnackbarMessage(message);
    setSnackbarSeverity(severity);
    setSnackbarOpen(true);
  };

  // 处理上传成功
  const handleUploadSuccess = (newImage) => {
    setImages(prevImages => [newImage, ...prevImages]);
    showSnackbar('图片上传成功');
  };

  // 处理图片删除后的更新
  const handleImagesChange = (updatedImages) => {
    setImages(updatedImages);
    showSnackbar('图片删除成功');
  };

  // 组件挂载时加载图片
  useEffect(() => {
    loadImages();
  }, []);

  return (
    <div className="App">
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            私人图库
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Add />}
            onClick={() => setUploadDialogOpen(true)}
          >
            添加图片
          </Button>
        </Toolbar>
      </AppBar>
      
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom>
            我的图片收藏
          </Typography>
          <Typography variant="body1" color="text.secondary">
            上传、管理和浏览您的私人图片集合
          </Typography>
        </Box>
        
        <ImageGrid 
          images={images} 
          loading={loading} 
          onImagesChange={handleImagesChange}
        />
      </Container>

      {/* 上传对话框 */}
      <ImageUploadDialog
        open={uploadDialogOpen}
        onClose={() => setUploadDialogOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />

      {/* 通知 */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={snackbarSeverity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </div>
  );
}

export default App;
