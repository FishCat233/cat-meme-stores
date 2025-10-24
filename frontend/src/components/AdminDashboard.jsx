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

const AdminDashboard = ({ open, onClose, user }) => {
  const [loading, setLoading] = useState(false);
  const [invitationCount, setInvitationCount] = useState(1);
  const [generatedCodes, setGeneratedCodes] = useState([]);
  const [error, setError] = useState('');
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState('success');

  // 生成邀请码
  const generateInvitations = async () => {
    if (invitationCount < 1 || invitationCount > 100) {
      setError('邀请码数量必须在1-100之间');
      return;
    }

    setLoading(true);
    setError('');
    
    try {
      const response = await fetch('http://localhost:8080/api/auth/invitations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        },
        body: JSON.stringify({ count: invitationCount })
      });

      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem('auth_token');
          throw new Error('登录已过期，请重新登录');
        }
        if (response.status === 403) {
          throw new Error('权限不足，需要管理员权限');
        }
        throw new Error('生成邀请码失败');
      }

      const codes = await response.json();
      setGeneratedCodes(codes);
      setSnackbarMessage(`成功生成 ${codes.length} 个邀请码`);
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
    } catch (err) {
      setError(err.message);
      setSnackbarMessage(err.message);
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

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
          <Box>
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