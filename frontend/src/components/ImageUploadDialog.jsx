import React, { useState } from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Box, Typography, CircularProgress } from '@mui/material';
import { uploadImage } from '../services/api';

const ImageUploadDialog = ({ open, onClose, onImageAdded }) => {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && ['image/jpeg', 'image/png', 'image/gif'].includes(selectedFile.type)) {
      setFile(selectedFile);
      setError('');
    } else {
      setFile(null);
      setError('请选择有效的图片文件 (JPEG, PNG, GIF)');
    }
  };

  const handleSubmit = async () => {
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
      formData.append('title', title);
      formData.append('description', description);

      const result = await uploadImage(formData);
      onImageAdded(result);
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
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            sx={{ mt: 2 }}
          />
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