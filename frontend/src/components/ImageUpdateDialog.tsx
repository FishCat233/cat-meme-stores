import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
} from '@mui/material';
import { updateImage } from '../services/api';
import { Image, Tag } from '../types';

interface ImageUpdateDialogProps {
  open: boolean;
  onClose: () => void;
  image: Image | null;
  onUpdateSuccess: (image: Image) => void;
}

const ImageUpdateDialog: React.FC<ImageUpdateDialogProps> = ({ open, onClose, image, onUpdateSuccess }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // 当对话框打开或图片改变时，重置表单
  useEffect(() => {
    if (open && image) {
      setTitle(image.title || '');
      setDescription(image.description || '');
      // 将标签数组转换为逗号分隔的字符串
      const tagsStr = image.tags && image.tags.length > 0
        ? image.tags.map(tag => tag.name || tag).join(', ') as string
        : '';
      setTagInput(tagsStr);
      setError('');
      
      // 检查认证状态
      const checkAuth = async () => {
        try {
          const response = await fetch('http://localhost:8080/api/auth/status', {
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json'
            }
          });
          setIsAuthenticated(response.ok);
        } catch (err) {
          setIsAuthenticated(false);
        }
      };
      checkAuth();
    }
  }, [open, image]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    
    if (!isAuthenticated) {
      setError('请先登录');
      return;
    }

    if (!image) {
      setError('没有可更新的图片');
      return;
    }

    // 验证必填字段
    if (!title.trim()) {
      setError('标题不能为空');
      return;
    }

    // 处理标签输入，分割为数组
    const tags = tagInput
      .split(/[,，]/)
      .map(tag => tag.trim())
      .filter(tag => tag !== '');

    setLoading(true);
    try {
      const updatedImage = await updateImage(
        image.id,
        title.trim(),
        description.trim(),
        tags
      );
      
      onUpdateSuccess(updatedImage);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新图片失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setError('');
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleCancel}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>编辑图片信息</DialogTitle>
      <DialogContent>
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" gutterBottom>
              图片预览
            </Typography>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'center',
                mb: 2,
                '& img': {
                  maxWidth: '100%',
                  maxHeight: 200,
                  objectFit: 'contain',
                },
              }}
            >
              {image && image.filepath && (
                <img
                  src={`http://localhost:8080${image.filepath}`}
                  alt={image.title || '图片预览'}
                />
              )}
            </Box>
          </Box>

          <TextField
            margin="normal"
            required
            fullWidth
            label="标题"
            value={title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
            placeholder="请输入图片标题"
            variant="outlined"
          />

          <TextField
            margin="normal"
            fullWidth
            label="描述"
            value={description}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDescription(e.target.value)}
            placeholder="请输入图片描述（可选）"
            variant="outlined"
            multiline
            rows={3}
          />

          <TextField
            margin="normal"
            fullWidth
            label="标签"
            value={tagInput}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTagInput(e.target.value)}
            placeholder="请输入标签，使用逗号分隔（可选）"
            variant="outlined"
            helperText="例如：可爱, 搞笑, 萌宠"
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleCancel} color="inherit">
          取消
        </Button>
        <Button
          type="submit"
          variant="contained"
          color="primary"
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? '保存中...' : '保存'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImageUpdateDialog;