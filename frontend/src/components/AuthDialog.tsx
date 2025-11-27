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
  Tabs,
  Tab
} from '@mui/material';
import { registerUser, loginUser } from '../services/api';
import { User, RegisterRequest } from '../types';

interface AuthDialogProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess: (user: User) => void;
}

interface LoginForm {
  username: string;
  password: string;
}

interface RegisterForm {
  username: string;
  display_name: string;
  password: string;
  invitation_code: string;
}

const AuthDialog: React.FC<AuthDialogProps> = ({ open, onClose, onAuthSuccess }) => {
  const [tabValue, setTabValue] = useState(0); // 0: 登录, 1: 注册
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 登录表单状态
  const [loginForm, setLoginForm] = useState<LoginForm>({
    username: '',
    password: ''
  });

  // 注册表单状态
  const [registerForm, setRegisterForm] = useState<RegisterForm>({
    username: '',
    display_name: '',
    password: '',
    invitation_code: ''
  });

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    setError('');
  };

  const handleLoginChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLoginForm({
      ...loginForm,
      [e.target.name]: e.target.value
    });
  };

  const handleRegisterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRegisterForm({
      ...registerForm,
      [e.target.name]: e.target.value
    });
  };

  const handleLogin = async () => {
    if (!loginForm.username || !loginForm.password) {
      setError('请填写所有必填字段');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await loginUser(loginForm);
      onAuthSuccess(result);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请重试');
      console.error('登录失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!registerForm.username || !registerForm.display_name || !registerForm.password) {
      setError('请填写所有必填字段');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 只发送非空的邀请码
      const userData: RegisterRequest = {
        username: registerForm.username,
        password: registerForm.password,
        invitationCode: registerForm.invitation_code.trim() || undefined
      };

      const result = await registerUser(userData);
      // 注册成功后自动登录
      const loginResult = await loginUser({
        username: registerForm.username,
        password: registerForm.password
      });
      onAuthSuccess(loginResult);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败，请重试');
      console.error('注册失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setLoginForm({ username: '', password: '' });
    setRegisterForm({ username: '', display_name: '', password: '', invitation_code: '' });
    setError('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            indicatorColor="primary"
            textColor="primary"
            centered
          >
            <Tab label="登录" />
            <Tab label="注册" />
          </Tabs>
        </Box>
      </DialogTitle>

      <DialogContent>
        {error && (
          <Typography variant="body2" color="error" sx={{ mb: 2 }}>
            {error}
          </Typography>
        )}

        {tabValue === 0 ? (
          // 登录表单
          <Box sx={{ mt: 1 }}>
            <TextField
              autoFocus
              margin="dense"
              label="用户名"
              name="username"
              type="text"
              fullWidth
              variant="outlined"
              value={loginForm.username}
              onChange={handleLoginChange}
              disabled={loading}
            />
            <TextField
              margin="dense"
              label="密码"
              name="password"
              type="password"
              fullWidth
              variant="outlined"
              value={loginForm.password}
              onChange={handleLoginChange}
              disabled={loading}
            />
          </Box>
        ) : (
          // 注册表单
          <Box sx={{ mt: 1 }}>
            <TextField
              autoFocus
              margin="dense"
              label="用户名"
              name="username"
              type="text"
              fullWidth
              variant="outlined"
              value={registerForm.username}
              onChange={handleRegisterChange}
              disabled={loading}
              helperText="用户名用于登录"
            />
            <TextField
              margin="dense"
              label="显示名称"
              name="display_name"
              type="text"
              fullWidth
              variant="outlined"
              value={registerForm.display_name}
              onChange={handleRegisterChange}
              disabled={loading}
              helperText="显示在界面上的名称"
            />
            <TextField
              margin="dense"
              label="密码"
              name="password"
              type="password"
              fullWidth
              variant="outlined"
              value={registerForm.password}
              onChange={handleRegisterChange}
              disabled={loading}
              helperText="密码长度至少6位"
            />
            <TextField
              margin="dense"
              label="邀请码（可选）"
              name="invitation_code"
              type="text"
              fullWidth
              variant="outlined"
              value={registerForm.invitation_code}
              onChange={handleRegisterChange}
              disabled={loading}
              helperText="如果有邀请码请输入"
            />
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          取消
        </Button>
        <Button
          variant="contained"
          color="primary"
          onClick={tabValue === 0 ? handleLogin : handleRegister}
          disabled={loading}
          endIcon={loading ? <CircularProgress size={16} /> : null}
        >
          {loading ? '处理中...' : (tabValue === 0 ? '登录' : '注册')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AuthDialog;