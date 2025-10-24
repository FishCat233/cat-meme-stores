import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  CircularProgress,
  FormControlLabel,
  Checkbox
} from '@mui/material';
import { uploadImage } from '../services/api';

const ImageUploadDialog = ({ open, onClose, onUploadSuccess, isAuthenticated, onRequireAuth }) => {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isPublic, setIsPublic] = useState(true);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // 检查文件类型
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(selectedFile.type)) {
        setError('请上传有效的图片文件 (JPEG, PNG, GIF, WebP)');
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setError('');
      // 如果没有输入标题，使用文件名作为标题
      if (!title) {
        setTitle(selectedFile.name.split('.').slice(0, -1).join('.'));
      }
    }
  };

  const handleSubmit = async () => {
    if (!isAuthenticated && onRequireAuth) {
      handleClose();
      onRequireAuth();
      return;
    }

    if (!file) {
      setError('请选择图片文件');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 准备FormData用于文件上传
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title || file.name.split('.').slice(0, -1).join('.'));
      formData.append('description', description);
      formData.append('tags', tags);
      formData.append('is_public', isPublic.toString());

      const result = await uploadImage(formData);
      onUploadSuccess(result);
      handleClose();
    } catch (err) {
      setError(err.message || '上传失败，请重试');
      console.error('Upload error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setTitle('');
    setDescription('');
    setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>添加新图片</DialogTitle>
      <DialogContent>
        <Box sx={{ mt: 2 }}>
          <input
            accept="image/*"
            style={{ display: 'none' }}
            id="contained-button-file"
            type="file"
            onChange={handleFileChange}
          />
          <label htmlFor="contained-button-file">
            <Button variant="outlined" component="span" fullWidth>
              选择图片
            </Button>
          </label>
          {file && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              已选择: {file.name} ({(file.size / 1024).toFixed(1)} KB)
            </Typography>
          )}
          {error && (
            <Typography variant="body2" color="error" sx={{ mt: 1 }}>
              {error}
            </Typography>
          )}

          <TextField
            autoFocus
            margin="dense"
            label="标题"
            fullWidth
            variant="outlined"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            sx={{ mt: 2 }}
          />
          <TextField
            margin="dense"
            label="描述"
            fullWidth
            variant="outlined"
            multiline
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={loading}
            sx={{ mt: 2 }}
          />
          <TextField
            margin="dense"
            label="标签（用逗号分隔）"
            fullWidth
            variant="outlined"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            disabled={loading}
            helperText="例如: 可爱, 搞笑, 黑猫"
            sx={{ mt: 2 }}
          />
          <Box sx={{ mt: 2, display: 'flex', alignItems: 'center' }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  disabled={loading}
                />
              }
              label="公开图片"
            />
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          取消
        </Button>
        <Button onClick={handleSubmit} color="primary" disabled={loading || !file}>
          {loading ? <CircularProgress size={24} /> : '上传'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImageUploadDialog;