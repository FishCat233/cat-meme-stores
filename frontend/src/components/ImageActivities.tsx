import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  CircularProgress,
  Box
} from '@mui/material';
import { fetchImageActivities } from '../services/api';
import { ImageActivity, User } from '../types';

interface ImageActivitiesProps {
  open: boolean;
  onClose: () => void;
  imageId: number;
}

const ImageActivities: React.FC<ImageActivitiesProps> = ({ open, onClose, imageId }) => {
  const [activities, setActivities] = useState<ImageActivity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && imageId) {
      fetchActivities();
    }
  }, [open, imageId]);

  const fetchActivities = async () => {
    if (!imageId) return;

    setLoading(true);
    setError('');

    try {
      const data = await fetchImageActivities(imageId);
      setActivities(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取活动记录失败');
      console.error('获取活动记录失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getActionTypeText = (type: string): string => {
    const typeMap: Record<string, string> = {
      'upload': '上传',
      'update': '更新',
      'delete': '删除',
      'view': '查看',
      'favorite': '收藏',
      'share': '分享'
    };
    return typeMap[type] || type;
  };

  const handleRefresh = () => {
    fetchActivities();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>图片操作记录</DialogTitle>

      <DialogContent>
        {error && (
          <Typography variant="body2" color="error" sx={{ mb: 2 }}>
            {error}
          </Typography>
        )}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <TableContainer component={Paper}>
            <Table aria-label="图片活动记录表格">
              <TableHead>
                <TableRow>
                  <TableCell>时间</TableCell>
                  <TableCell>操作类型</TableCell>
                  <TableCell>操作用户</TableCell>
                  <TableCell>IP地址</TableCell>
                  <TableCell>详细信息</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {activities.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      暂无操作记录
                    </TableCell>
                  </TableRow>
                ) : (
                  activities.map((activity) => (
                    <TableRow key={activity.id}>
                      <TableCell>{formatDate(activity.created_at)}</TableCell>
                      <TableCell>
                        <span style={{
                          color: activity.action_type === 'delete' ? '#d32f2f' : '#1976d2',
                          fontWeight: 500
                        }}>
                          {getActionTypeText(activity.type)}
                        </span>
                      </TableCell>
                      <TableCell>{activity.user?.display_name || '未知用户'}</TableCell>
                      <TableCell>{activity.ip_address || '未知IP'}</TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {activity.details || '无详细信息'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>

      <DialogActions>
        {!loading && (
          <Button onClick={handleRefresh} variant="outlined" color="primary">
            刷新
          </Button>
        )}
        <Button onClick={onClose}>关闭</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImageActivities;