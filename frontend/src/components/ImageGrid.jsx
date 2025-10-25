import React from 'react';
import {
  Grid,
  Card,
  CardContent,
  Typography,
  CardMedia,
  Box,
  IconButton,
  Tooltip,
  CardActions,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
  Divider
} from '@mui/material';
import { Delete, Info, History, Edit } from '@mui/icons-material';
import ImageActivities from './ImageActivities';
import { deleteImage } from '../services/api';

const ImageGrid = ({ images, loading, onDelete, onImageUpdate, isAuthenticated, user }) => {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
  const [imageToDelete, setImageToDelete] = React.useState(null);
  const [infoOpen, setInfoOpen] = React.useState(false);
  const [selectedImage, setSelectedImage] = React.useState(null);
  const [deleting, setDeleting] = React.useState(false);
  const [activitiesDialogOpen, setActivitiesDialogOpen] = React.useState(false);
  const [activitiesImageId, setActivitiesImageId] = React.useState(null);

  const handleDeleteClick = (image) => {
    setImageToDelete(image);
    setDeleteConfirmOpen(true);
  };

  const handleEditClick = (image) => {
    if (onImageUpdate) {
      onImageUpdate(image);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!imageToDelete) return;

    setDeleting(true);
    try {
      await deleteImage(imageToDelete.id);
      // 从列表中移除图片
      if (onDelete) {
        onDelete(imageToDelete.id);
      }
      setDeleteConfirmOpen(false);
    } catch (error) {
      console.error('删除图片失败:', error);
      alert('删除失败: ' + (error.message || '未知错误'));
    } finally {
      setDeleting(false);
    }
  };

  // 打开活动记录对话框
  const handleOpenActivities = (imageId) => {
    if (!isAuthenticated) {
      alert('请先登录查看操作记录');
      return;
    }
    setActivitiesImageId(imageId);
    setActivitiesDialogOpen(true);
  };

  // 关闭活动记录对话框
  const handleCloseActivities = () => {
    setActivitiesDialogOpen(false);
    setActivitiesImageId(null);
  };

  const handleInfoClick = (image) => {
    setSelectedImage(image);
    setInfoOpen(true);
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <Typography variant="h6" color="text.secondary">
          加载中...
        </Typography>
      </Box>
    );
  }

  if (!images || images.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh', flexDirection: 'column' }}>
        <Typography variant="h6" color="text.secondary">
          还没有图片
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          点击上方的按钮添加新图片
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Grid container spacing={3} sx={{ mt: 2 }}>
        {images.map((image) => (
          <Grid item xs={12} sm={6} md={4} lg={3} key={image.id}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
              {/* 操作按钮 */}
              <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 1, display: 'flex', gap: 1 }}>
                <Tooltip title="查看详情">
                  <IconButton
                    sx={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', '&:hover': { backgroundColor: 'white' } }}
                    onClick={() => handleInfoClick(image)}
                  >
                    <Info fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="编辑图片">
                  <IconButton
                    sx={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', '&:hover': { backgroundColor: 'white', color: 'primary.main' } }}
                    onClick={() => handleEditClick(image)}
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="删除图片">
                  <IconButton
                    sx={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', '&:hover': { backgroundColor: 'white', color: 'error.main' } }}
                    onClick={() => handleDeleteClick(image)}
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="操作记录">
                  <IconButton
                    sx={{ backgroundColor: 'rgba(255, 255, 255, 0.8)', '&:hover': { backgroundColor: 'white' } }}
                    onClick={() => handleOpenActivities(image.id)}
                  >
                    <History fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>

              <CardMedia
                component="img"
                height="200"
                image={`http://localhost:8080${image.filepath}`}
                alt={image.title || image.filename}
                sx={{ objectFit: 'cover' }}
              />
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography gutterBottom variant="h6" component="div" noWrap>
                  {image.title || image.filename}
                </Typography>
                {image.description && (
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {image.description}
                  </Typography>
                )}
                {image.tags && image.tags.length > 0 && (
                  <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {image.tags.map((tag, index) => (
                      <Typography key={index} variant="body2" component="span" sx={{
                        bgcolor: 'primary.main',
                        color: 'white',
                        px: 1,
                        py: 0.5,
                        borderRadius: 1
                      }}>
                        {tag.name || tag}
                      </Typography>
                    ))}
                  </Box>
                )}
                {image.owner_display_name && (
                  <Box sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Info fontSize="small" color="primary" />
                    <Typography variant="caption" color="text.secondary">
                      {image.owner_display_name}
                    </Typography>
                  </Box>
                )}
              </CardContent>
              <CardActions sx={{ justifyContent: 'flex-end', p: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {image.created_at ? new Date(image.created_at).toLocaleDateString() : ''}
                </Typography>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* 删除确认对话框 */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
      >
        <DialogTitle>确认删除</DialogTitle>
        <DialogContent>
          <DialogContentText>
            确定要删除图片 "{imageToDelete?.title || imageToDelete?.filename}" 吗？此操作无法撤销。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>
            取消
          </Button>
          <Button onClick={handleDeleteConfirm} color="error" disabled={deleting}>
            {deleting ? '删除中...' : '删除'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 图片详情对话框 */}
      <Dialog
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{selectedImage?.title || selectedImage?.filename}</DialogTitle>
        <DialogContent>
          {selectedImage && (
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 3 }}>
              <Box sx={{ flexShrink: 0, width: { xs: '100%', md: 300 } }}>
                <img
                  src={`http://localhost:8080${selectedImage.filepath}`}
                  alt={selectedImage.title || selectedImage.filename}
                  style={{ width: '100%', height: 'auto', objectFit: 'cover', borderRadius: 4 }}
                />
              </Box>
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  文件名: {selectedImage.filename}
                </Typography>
                {selectedImage.description && (
                  <Typography variant="body1" gutterBottom>
                    描述: {selectedImage.description}
                  </Typography>
                )}
                {selectedImage.created_at && (
                  <Typography variant="caption" color="text.secondary">
                    创建时间: {new Date(selectedImage.created_at).toLocaleString()}
                  </Typography>
                )}
                {selectedImage.updated_at && selectedImage.updated_at !== selectedImage.created_at && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                    更新时间: {new Date(selectedImage.updated_at).toLocaleString()}
                  </Typography>
                )}
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button
            variant="outlined"
            color="primary"
            startIcon={<Edit />}
            onClick={() => {
              setInfoOpen(false);
              if (selectedImage) {
                handleEditClick(selectedImage);
              }
            }}
          >
            编辑图片
          </Button>
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<History />}
            onClick={() => {
              handleOpenActivities(selectedImage.id);
            }}
          >
            查看操作记录
          </Button>
          <Button onClick={() => setInfoOpen(false)}>
            关闭
          </Button>
        </DialogActions>

        {/* 活动记录对话框 */}
        <ImageActivities
          open={activitiesDialogOpen}
          onClose={handleCloseActivities}
          imageId={activitiesImageId}
        />
      </Dialog>
    </>
  );
};

export default ImageGrid;