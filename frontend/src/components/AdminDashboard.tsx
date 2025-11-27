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
  Alert,
  Tabs,
  Tab,
  FormControlLabel,
  Switch,
  Pagination
} from '@mui/material';
import { createInvitationCodes, getUnusedInvitations, getUsers, updateUser, deleteUser } from '../services/api';
import { User, InvitationCode, UserUpdateData } from '../types';

interface AdminDashboardProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
}

interface PaginationInfo {
  current: number;
  pageSize: number;
  total: number;
  totalPages?: number;
}

interface UserResponse {
  users: User[];
  pagination: PaginationInfo;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ open, onClose, user }) => {
  // 通用状态
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState<'success' | 'error' | 'warning' | 'info'>('success');
  const [activeTab, setActiveTab] = useState(0);

  // 邀请码相关状态
  const [invitationCount, setInvitationCount] = useState(1);
  const [generatedCodes, setGeneratedCodes] = useState<InvitationCode[]>([]);
  const [unusedInvitations, setUnusedInvitations] = useState<InvitationCode[]>([]);

  // 用户管理相关状态
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({ current: 1, pageSize: 10, total: 0 });
  const [editingUser, setEditingUser] = useState<number | null>(null);
  const [updatingUser, setUpdatingUser] = useState(false);
  const [userUpdateData, setUserUpdateData] = useState<UserUpdateData>({ display_name: '', is_admin: false, locked: false });

  // 加载未使用的邀请码
  const loadUnusedInvitations = async () => {
    if (!open) return;

    setLoading(true);
    try {
      const invitations = await getUnusedInvitations();
      setUnusedInvitations(invitations || []);
    } catch (err) {
      console.error('获取未使用邀请码失败:', err);
      setSnackbarMessage(err instanceof Error ? err.message : '获取未使用邀请码失败');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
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
      const codes = response.data || [];
      setGeneratedCodes(codes);
      setSnackbarMessage(`成功生成 ${codes.length} 个邀请码`);
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      // 重新加载未使用的邀请码
      loadUnusedInvitations();
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成邀请码失败');
      setSnackbarMessage(err instanceof Error ? err.message : '生成邀请码失败');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // 当对话框打开时加载数据
  useEffect(() => {
    if (open && user?.is_admin) {
      loadUnusedInvitations();
      loadUsers();
    }
  }, [open, user]);

  // 当页码或每页数量变化时重新加载用户
  useEffect(() => {
    if (open && user?.is_admin && activeTab === 1) {
      loadUsers(pagination.current, pagination.pageSize);
    }
  }, [pagination.current, pagination.pageSize]);

  // 复制邀请码
  const copyToClipboard = (text: string) => {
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

  // 加载用户列表
  const loadUsers = async (page = 1, pageSize = 10) => {
    if (!open) return;

    setLoading(true);
    try {
      const response: UserResponse = await getUsers(page, pageSize);
      setUsers(response.users || []);
      setPagination({
        current: response.pagination?.current || 1,
        pageSize: response.pagination?.pageSize || 10,
        total: response.pagination?.total || 0,
        totalPages: response.pagination?.totalPages || 1
      });
    } catch (err) {
      console.error('获取用户列表失败:', err);
      setSnackbarMessage(err instanceof Error ? err.message : '获取用户列表失败');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // 开始编辑用户
  const startEditingUser = (userItem: User) => {
    setEditingUser(userItem.id);
    setUserUpdateData({
      display_name: userItem.display_name || userItem.username,
      is_admin: userItem.is_admin || false,
      locked: userItem.locked || false
    });
  };

  // 取消编辑
  const cancelEditing = () => {
    setEditingUser(null);
    setUserUpdateData({ display_name: '', is_admin: false, locked: false });
  };

  // 保存用户更新
  const saveUserUpdate = async (userId: number) => {
    setUpdatingUser(true);
    try {
      await updateUser(userId, userUpdateData);
      setSnackbarMessage('用户信息更新成功');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      setEditingUser(null);
      setUserUpdateData({ display_name: '', is_admin: false, locked: false });
      // 重新加载用户列表
      loadUsers(pagination.current, pagination.pageSize);
    } catch (err) {
      console.error('更新用户失败:', err);
      setSnackbarMessage(err instanceof Error ? err.message : '更新用户失败');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setUpdatingUser(false);
    }
  };

  // 删除用户
  const handleDeleteUser = async (userId: number, username: string) => {
    if (!window.confirm(`确定要删除用户 ${username} 吗？此操作无法撤销。`)) {
      return;
    }

    setLoading(true);
    try {
      await deleteUser(userId);
      setSnackbarMessage('用户删除成功');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      // 重新加载用户列表
      loadUsers(pagination.current, pagination.pageSize);
    } catch (err) {
      console.error('删除用户失败:', err);
      setSnackbarMessage(err instanceof Error ? err.message : '删除用户失败');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  // 处理分页变化
  const handlePageChange = (_event: React.ChangeEvent<unknown>, value: number) => {
    setPagination(prev => ({ ...prev, current: value }));
  };

  // 处理标签页变化
  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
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
        {/* 标签页导航 */}
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          aria-label="管理员功能标签"
          sx={{ mb: 3 }}
        >
          <Tab label="邀请码管理" />
          <Tab label="用户管理" />
        </Tabs>
        {/* 邀请码管理标签页 */}
        {activeTab === 0 && (
          <>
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
                      unusedInvitations.map((invitation) => (
                        <TableRow key={invitation.id}>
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
          </>
        )}

        {/* 用户管理标签页 */}
        {activeTab === 1 && (
          <>
            <Box mb={4}>
              <Typography variant="h6" gutterBottom>
                用户列表
              </Typography>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>用户名</TableCell>
                      <TableCell>显示名称</TableCell>
                      <TableCell>管理员权限</TableCell>
                      <TableCell>锁定状态</TableCell>
                      <TableCell>注册时间</TableCell>
                      <TableCell>操作</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.length > 0 ? (
                      users.map((userItem) => (
                        <TableRow key={userItem.id}>
                          <TableCell>{userItem.username}</TableCell>
                          <TableCell>
                            {editingUser === userItem.id ? (
                              <TextField
                                size="small"
                                value={userUpdateData.display_name || ''}
                                onChange={(e) => setUserUpdateData(prev => ({ ...prev, display_name: e.target.value }))}
                                fullWidth
                              />
                            ) : (
                              userItem.display_name || userItem.username
                            )}
                          </TableCell>
                          <TableCell>
                            {editingUser === userItem.id ? (
                              <FormControlLabel
                                control={
                                  <Switch
                                    checked={userUpdateData.is_admin || false}
                                    onChange={(e) => setUserUpdateData(prev => ({ ...prev, is_admin: e.target.checked }))}
                                    disabled={userItem.id === user?.id}
                                  />
                                }
                                label={userUpdateData.is_admin ? '是' : '否'}
                              />
                            ) : (
                              userItem.is_admin ? '是' : '否'
                            )}
                          </TableCell>
                          <TableCell>
                            {editingUser === userItem.id ? (
                              <FormControlLabel
                                control={
                                  <Switch
                                    checked={userUpdateData.locked || false}
                                    onChange={(e) => setUserUpdateData(prev => ({ ...prev, locked: e.target.checked }))}
                                    disabled={userItem.id === user?.id}
                                  />
                                }
                                label={userUpdateData.locked ? '是' : '否'}
                              />
                            ) : (
                              userItem.locked ? '是' : '否'
                            )}
                          </TableCell>
                          <TableCell>
                            {new Date(userItem.created_at).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            {editingUser === userItem.id ? (
                              <Box display="flex" gap={1}>
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="primary"
                                  onClick={() => saveUserUpdate(userItem.id)}
                                  disabled={updatingUser}
                                >
                                  保存
                                </Button>
                                <Button
                                  size="small"
                                  onClick={cancelEditing}
                                  disabled={updatingUser}
                                >
                                  取消
                                </Button>
                              </Box>
                            ) : (
                              <Box display="flex" gap={1}>
                                <Button
                                  size="small"
                                  onClick={() => startEditingUser(userItem)}
                                  disabled={loading}
                                >
                                  编辑
                                </Button>
                                <Button
                                  size="small"
                                  color="error"
                                  onClick={() => handleDeleteUser(userItem.id, userItem.username)}
                                  disabled={loading || userItem.id === user?.id}
                                >
                                  删除
                                </Button>
                              </Box>
                            )}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} align="center">
                          {loading ? '加载中...' : '暂无用户'}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              {/* 分页控件 */}
              <Box mt={3} display="flex" justifyContent="center">
                <Pagination
                  count={Math.ceil(pagination.total / pagination.pageSize)}
                  page={pagination.current}
                  onChange={handlePageChange}
                  color="primary"
                  disabled={loading}
                />
              </Box>
            </Box>
          </>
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