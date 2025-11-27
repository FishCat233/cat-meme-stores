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
import { Image, User } from '../types';

interface ImageGridProps {
  images: Image[];
  loading: boolean;
  onDelete: (imageId: number) => void;
  onImageUpdate: (image: Image) => void;
  isAuthenticated: boolean;
  user: User | null;
}

const ImageGrid: React.FC<ImageGridProps> = ({ images, loading, onDelete, onImageUpdate, isAuthenticated, user }) => {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);
  const [imageToDelete, setImageToDelete] = React.useState<Image | null>(null);
  const [infoOpen, setInfoOpen] = React.useState(false);
  const [selectedImage, setSelectedImage] = React.useState<Image | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [activitiesDialogOpen, setActivitiesDialogOpen] = React.useState(false);
  const [activitiesImageId, setActivitiesImageId] = React.useState<number | null>(null);

  const handleDeleteClick = (image: Image) => {
    setImageToDelete(image);
    setDeleteConfirmOpen(true);
  };

  const handleEditClick = (image: Image) => {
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
      alert('删除失败: ' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setDeleting(false);
    }
  };

  // 打开活动记录对话框
  const handleOpenActivities = (imageId: number) => {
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

  const handleInfoClick = (image: Image) => {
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
          成为第一个上传图片的用户吧！
        </Typography>
      </Box>
    );
  }

  return (
    <>
      <Grid container spacing={3}>
        {images.map((image) => (
          <Grid item xs={12} sm={6} md={4} key={image.id}>
            <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <CardMedia
                component="img"
                height="200"
                image={image.url}
                alt={image.title}
                sx={{ objectFit: 'cover' }}
              />
              <CardContent sx={{ flexGrow: 1 }}>
                <Typography gutterBottom variant="h5" component="h2">
                  {image.title}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {image.description}
                </Typography>
                <Box sx={{ mt: 1 }}>
                  {image.Tags.map((tag) => (
                    <span
                      key={tag.id}
                      style={{
                        backgroundColor: '#f0f0f0',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        marginRight: '4px',
                        fontSize: '0.75rem',
                        display: 'inline-block',
                        marginBottom: '4px'
                      }}
                    >
                      #{tag.name}
                    </span>
                  ))}
                </Box>
              </CardContent>
              <Divider />
              <CardActions sx={{ justifyContent: 'space-between', px: 1, pb: 1 }}>
                <Box>
                  <Tooltip title="查看详情">
                    <IconButton size="small" onClick={() => handleInfoClick(image)}>
                      <Info />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="查看操作记录">
                    <IconButton size="small" onClick={() => handleOpenActivities(image.id)}>
                      <History />
                    </IconButton>
                  </Tooltip>
                </Box>
                <Box>
                  {(isAuthenticated && (user?.isAdmin || user?.id === image.userID)) && (
                    <>
                      <Tooltip title="编辑">
                        <IconButton size="small" onClick={() => handleEditClick(image)}>
                          <Edit />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="删除">
                        <IconButton size="small" onClick={() => handleDeleteClick(image)}>
                          <Delete />
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                </Box>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* 删除确认对话框 */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-description"
      >
        <DialogTitle id="delete-dialog-title">确认删除</DialogTitle>
        <DialogContent>
          <DialogContentText id="delete-dialog-description">
            确定要删除图片 "{imageToDelete?.title}" 吗？此操作不可恢复。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} color="primary">
            取消
          </Button>
          <Button
            onClick={handleDeleteConfirm}
            color="primary"
            variant="contained"
            disabled={deleting}
          >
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
        <DialogTitle>{selectedImage?.title}</DialogTitle>
        <DialogContent>
          <img
            src={selectedImage?.url}
            alt={selectedImage?.title}
            style={{ width: '100%', maxHeight: '400px', objectFit: 'contain' }}
          />
          <DialogContentText sx={{ mt: 2 }}>
            {selectedImage?.description}
          </DialogContentText>
          <Box sx={{ mt: 2 }}>
            {selectedImage?.Tags.map((tag) => (
              <span
                key={tag.id}
                style={{
                  backgroundColor: '#f0f0f0',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  marginRight: '4px',
                  fontSize: '0.75rem',
                  display: 'inline-block',
                  marginBottom: '4px'
                }}
              >
                #{tag.name}
              </span>
            ))}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInfoOpen(false)} color="primary">
            关闭
          </Button>
        </DialogActions>
      </Dialog>

      {/* 活动记录对话框 */}
      {activitiesImageId && (
        <ImageActivities
          imageId={activitiesImageId}
          open={activitiesDialogOpen}
          onClose={handleCloseActivities}
        />
      )}
    </>
  );
};

export default ImageGrid;