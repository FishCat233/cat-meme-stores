import React, { useState, useEffect } from 'react';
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Snackbar,
  Alert
} from '@mui/material';
import { createInvitationCodes, getUnusedInvitations } from '../services/api';

const AdminDashboard = ({ open, onClose, user }) => {
  const [loading, setLoading] = useState(false);
  const [invitationCount, setInvitationCount] = useState(1);
  const [generatedCodes, setGeneratedCodes] = useState([]);
  const [unusedInvitations, setUnusedInvitations] = useState([]);
  const [error, setError] = useState('');
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState('success');

  // 加载未使用的邀请码
  const loadUnusedInvitations = async () => {
    if (!open) return;
    
    setLoading(true);
    try {
      const invitations = await getUnusedInvitations();
      setUnusedInvitations(invitations.data || []);
    } catch (err) {
      console.error('获取未使用邀请码失败:', err);
    } finally {
      setLoading(false);
    }
  };

  // 生成邀请码
  const generateInvitations = async () => {
    if (invitationCount < 1 || invitationCount > 100) {
      setError('邀请码数量必须在1-100之间');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await createInvitationCodes(invitationCount);
      setGeneratedCodes(response.data || []);
      setSnackbarMessage(`成功生成 ${response.data?.length || 0} 个邀请码`);
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      // 重新加载未使用的邀请码
      loadUnusedInvitations();
    } catch (err) {
      setError(err.message);
      setSnackbarMessage(err.message);
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // 当对话框打开时加载未使用的邀请码
  useEffect(() => {
    if (open && user?.is_admin) {
      loadUnusedInvitations();
    }
  }, [open, user]);

  // 复制邀请码
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
      .then(() => {
        setSnackbarMessage('邀请码已复制到剪贴板');
        setSnackbarSeverity('success');
        setSnackbarOpen(true);
      })
      .catch(() => {
        setSnackbarMessage('复制失败');
        setSnackbarSeverity('error');
        setSnackbarOpen(true);
      });
  };

  // 检查是否为管理员
  const isAdmin = user?.is_admin || false;

  if (!isAdmin) {
    return (
      <Dialog open={open} onClose={onClose}>
        <DialogTitle>权限不足</DialogTitle>
        <DialogContent>
          <Typography variant="body1">
            只有管理员可以访问此功能
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>关闭</Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>管理控制台</DialogTitle>
      <DialogContent>
        <Box mb={4}>
          <Typography variant="h6" gutterBottom>
            生成邀请码
          </Typography>
          <TextField
            label="邀请码数量"
            type="number"
            min="1"
            max="100"
            value={invitationCount}
            onChange={(e) => setInvitationCount(Math.max(1, Math.min(100, parseInt(e.target.value) || 1)))}
            fullWidth
            margin="normal"
          />
          {error && (
            <Typography color="error" variant="body2">
              {error}
            </Typography>
          )}
          <Box mt={2}>
            <Button 
              variant="contained" 
              color="primary"
              onClick={generateInvitations}
              disabled={loading}
              startIcon={loading ? <CircularProgress size={20} /> : null}
            >
              生成邀请码
            </Button>
          </Box>
        </Box>

        {generatedCodes.length > 0 && (
          <Box mb={4}>
            <Typography variant="h6" gutterBottom>
              生成的邀请码
            </Typography>
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>邀请码</TableCell>
                    <TableCell>操作</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {generatedCodes.map((code, index) => (
                    <TableRow key={index}>
                      <TableCell>{code.code}</TableCell>
                      <TableCell>
                        <Button 
                          size="small" 
                          onClick={() => copyToClipboard(code.code)}
                        >
                          复制
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        )}

        {/* 未使用的邀请码列表 */}
        <Box>
          <Typography variant="h6" gutterBottom>
            未使用的邀请码
          </Typography>
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>邀请码</TableCell>
                  <TableCell>创建时间</TableCell>
                  <TableCell>操作</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {unusedInvitations.length > 0 ? (
                  unusedInvitations.map((invitation, index) => (
                    <TableRow key={invitation.id || index}>
                      <TableCell>{invitation.code}</TableCell>
                      <TableCell>{new Date(invitation.created_at).toLocaleString()}</TableCell>
                      <TableCell>
                        <Button 
                          size="small" 
                          onClick={() => copyToClipboard(invitation.code)}
                        >
                          复制
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      {loading ? '加载中...' : '暂无未使用的邀请码'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>关闭</Button>
      </DialogActions>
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
    </Dialog>
  );
};

export default AdminDashboard;