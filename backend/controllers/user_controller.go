package controllers

import (
	"encoding/json"
	"errors"
	"math/rand"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/FishCat233/cat-memes-stores/config"
	"github.com/FishCat233/cat-memes-stores/middleware"
	"github.com/FishCat233/cat-memes-stores/models"
	"gorm.io/gorm"
)

// UserController 用户控制器
type UserController struct {
	db *gorm.DB
}

// NewUserController 创建用户控制器实例
func NewUserController() *UserController {
	return &UserController{
		db: config.GetDB(),
	}
}

// RegisterRequest 注册请求结构
// @Description 用户注册请求的数据结构
// @Param username body string true "用户名" example("user123")
// @Param display_name body string true "显示名称" example("用户123")
// @Param password body string true "密码" example("password123")
// @Param invitation_code body string false "邀请码" example("ABC123")
type RegisterRequest struct {
	Username       string  `json:"username"`
	DisplayName    string  `json:"display_name"`
	Password       string  `json:"password"`
	InvitationCode *string `json:"invitation_code,omitempty"`
}

// LoginRequest 登录请求结构
// @Description 用户登录请求的数据结构
// @Param username body string true "用户名" example("user123")
// @Param password body string true "密码" example("password123")
type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// TokenResponse token响应结构
type TokenResponse struct {
	Token     string      `json:"token"`
	User      models.User `json:"user"`
	ExpiresIn int64       `json:"expires_in"`
}

// CreateInvitationRequest 创建邀请码请求
type CreateInvitationRequest struct {
	Count int `json:"count"` // 生成的邀请码数量
}

// Register 用户注册
// @Summary 用户注册
// @Description 创建新用户账户
// @Tags 用户管理
// @Accept json
// @Produce json
// @Param request body RegisterRequest true "注册请求"
// @Success 200 {object} TokenResponse "注册成功"
// @Failure 400 {object} map[string]string "请求参数错误"
// @Failure 409 {object} map[string]string "用户名已存在"
// @Failure 500 {object} map[string]string "服务器内部错误"
// @Router /auth/register [post]
func (uc *UserController) Register(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "无效的请求数据", http.StatusBadRequest)
		return
	}

	// 验证必填字段
	if req.Username == "" || req.DisplayName == "" || req.Password == "" {
		http.Error(w, "用户名、显示名和密码不能为空", http.StatusBadRequest)
		return
	}

	// 检查用户名是否已存在
	_, err := models.GetUserByUsername(uc.db, req.Username)
	if err == nil {
		http.Error(w, "用户名已存在", http.StatusConflict)
		return
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		http.Error(w, "数据库查询错误", http.StatusInternalServerError)
		return
	}

	// 创建普通用户
	user, err := models.CreateUser(uc.db, req.Username, req.DisplayName, req.Password, false, req.InvitationCode)
	if err != nil {
		http.Error(w, "注册失败: "+err.Error(), http.StatusBadRequest)
		return
	}

	// 生成JWT令牌
	token, err := middleware.GenerateToken(user.ID, user.Username, user.IsAdmin)
	if err != nil {
		http.Error(w, "生成token失败", http.StatusInternalServerError)
		return
	}

	// 设置token到cookie
	cookie := &http.Cookie{
		Name:     "auth_token",
		Value:    token,
		Path:     "/",
		MaxAge:   86400, // 24小时
		Secure:   false, // 开发环境设为false，生产环境应设为true
		HttpOnly: true,  // 防止XSS攻击
		SameSite: http.SameSiteLaxMode,
	}
	http.SetCookie(w, cookie)

	// 返回用户信息，不包含token
	response := struct {
		User      models.User `json:"user"`
		ExpiresIn int64       `json:"expires_in"`
	}{
		User:      *user,
		ExpiresIn: 86400, // 24小时
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// Login 用户登录
// @Summary 用户登录
// @Description 用户登录获取JWT令牌
// @Tags 用户管理
// @Accept json
// @Produce json
// @Param request body LoginRequest true "登录请求"
// @Success 200 {object} TokenResponse "登录成功"
// @Failure 400 {object} map[string]string "请求参数错误"
// @Failure 401 {object} map[string]string "用户名或密码错误"
// @Failure 423 {object} map[string]string "用户账号被锁定"
// @Failure 500 {object} map[string]string "服务器内部错误"
// @Router /auth/login [post]
func (uc *UserController) Login(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "无效的请求数据", http.StatusBadRequest)
		return
	}

	// 验证必填字段
	if req.Username == "" || req.Password == "" {
		http.Error(w, "用户名和密码不能为空", http.StatusBadRequest)
		return
	}

	// 获取用户
	user, err := models.GetUserByUsername(uc.db, req.Username)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			// 为了安全，不区分用户名不存在和密码错误
			http.Error(w, "用户名或密码错误", http.StatusUnauthorized)
		} else {
			http.Error(w, "数据库查询错误", http.StatusInternalServerError)
		}
		return
	}

	// 检查用户是否被锁定
	if user.IsLockedOut() {
		http.Error(w, "账户已被锁定，请稍后再试", http.StatusLocked)
		return
	}

	// 验证密码
	if !user.CheckPassword(req.Password) {
		// 增加失败尝试次数
		user.IncrementFailedAttempts()
		uc.db.Save(user)
		http.Error(w, "用户名或密码错误", http.StatusUnauthorized)
		return
	}

	// 登录成功，重置失败尝试次数
	user.ResetFailedAttempts()
	now := time.Now()
	user.LastLogin = &now
	uc.db.Save(user)

	// 生成JWT令牌
	token, err := middleware.GenerateToken(user.ID, user.Username, user.IsAdmin)
	if err != nil {
		http.Error(w, "生成token失败", http.StatusInternalServerError)
		return
	}

	// 设置token到cookie
	cookie := &http.Cookie{
		Name:     "auth_token",
		Value:    token,
		Path:     "/",
		MaxAge:   86400, // 24小时
		Secure:   false, // 开发环境设为false，生产环境应设为true
		HttpOnly: true,  // 防止XSS攻击
		SameSite: http.SameSiteLaxMode,
	}
	http.SetCookie(w, cookie)

	// 返回用户信息，不包含token
	response := struct {
		User      models.User `json:"user"`
		ExpiresIn int64       `json:"expires_in"`
	}{
		User:      *user,
		ExpiresIn: 86400, // 24小时
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// CreateAdmin 创建管理员用户
// @Summary 创建管理员用户
// @Description 创建具有管理员权限的新用户
// @Tags 用户管理
// @Param username query string true "用户名"
// @Param displayName query string true "显示名称"
// @Param password query string true "密码"
// @Success 200 {object} models.User "管理员用户创建成功"
// @Failure 500 {object} map[string]string "创建管理员失败"
// @Security BearerAuth
// @Router /auth/admin [post]
func (uc *UserController) CreateAdmin(username, displayName, password string) (*models.User, error) {
	// 检查是否已存在管理员
	var count int64
	uc.db.Model(&models.User{}).Where("is_admin = ?", true).Count(&count)
	if count > 0 {
		return nil, errors.New("管理员已存在")
	}

	// 创建管理员
	return models.CreateUser(uc.db, username, displayName, password, true, nil)
}

// CreateInvitationCodes 创建邀请码
// @Summary 创建邀请码
// @Description 生成新的用户注册邀请码
// @Tags 用户管理
// @Accept json
// @Produce json
// @Param request body CreateInvitationRequest true "创建邀请码请求"
// @Success 200 {array} models.InvitationCode "邀请码创建成功"
// @Failure 400 {object} map[string]string "请求参数错误"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 403 {object} map[string]string "需要管理员权限"
// @Failure 500 {object} map[string]string "创建邀请码失败"
// @Security BearerAuth
// @Router /auth/invitations [post]
func (uc *UserController) CreateInvitationCodes(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req CreateInvitationRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "无效的请求数据", http.StatusBadRequest)
		return
	}

	// 验证数量
	if req.Count <= 0 || req.Count > 100 {
		http.Error(w, "邀请码数量必须在1-100之间", http.StatusBadRequest)
		return
	}

	// 生成邀请码
	var codes []models.InvitationCode
	for i := 0; i < req.Count; i++ {
		// 生成随机邀请码
		codeStr := generateRandomCode(10)
		code, err := models.CreateInvitationCode(uc.db, codeStr)
		if err != nil {
			http.Error(w, "生成邀请码失败", http.StatusInternalServerError)
			return
		}
		codes = append(codes, *code)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(codes)
}

// GetUnusedInvitations 获取未使用的邀请码
// @Summary 获取未使用的邀请码
// @Description 获取系统中所有未使用的用户注册邀请码
// @Tags 用户管理
// @Accept json
// @Produce json
// @Success 200 {array} models.InvitationCode "未使用的邀请码列表"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 403 {object} map[string]string "需要管理员权限"
// @Failure 500 {object} map[string]string "获取邀请码失败"
// @Security BearerAuth
// @Router /auth/invitations [get]
func (uc *UserController) GetUnusedInvitations(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	codes, err := models.GetUnusedInvitationCodes(uc.db)
	if err != nil {
		http.Error(w, "获取邀请码失败", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(codes)
}

// Logout 用户登出
// @Summary 用户登出
// @Description 用户登出系统
// @Tags 用户管理
// @Accept json
// @Produce json
// @Success 200 {object} map[string]string "登出成功"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 500 {object} map[string]string "登出失败"
// @Security BearerAuth
// @Router /auth/logout [post]
func (uc *UserController) Logout(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// 清除认证cookie
	cookie := &http.Cookie{
		Name:     "auth_token",
		Path:     "/",
		MaxAge:   -1, // 设置为-1表示立即删除
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	}
	http.SetCookie(w, cookie)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"message": "登出成功"})
}

// CheckAuthStatus 检查用户认证状态
// @Summary 检查用户认证状态
// @Description 检查当前用户的认证状态和权限信息
// @Tags 用户管理
// @Accept json
// @Produce json
// @Success 200 {object} models.User "用户认证状态信息"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 500 {object} map[string]string "检查认证状态失败"
// @Security BearerAuth
// @Router /auth/status [get]
func (uc *UserController) CheckAuthStatus(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// 尝试从请求头获取用户ID
	userIDStr := r.Header.Get("X-User-ID")
	if userIDStr == "" {
		http.Error(w, "未认证", http.StatusUnauthorized)
		return
	}

	userID, err := strconv.ParseUint(userIDStr, 10, 64)

	if err != nil {
		http.Error(w, "无效的用户ID", http.StatusUnauthorized)
		return
	}
	user, err := models.GetUserByID(uc.db, uint(userID))
	if err != nil {
		http.Error(w, "用户不存在", http.StatusUnauthorized)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"authenticated": true,
		"user": map[string]interface{}{
			"id":           user.ID,
			"username":     user.Username,
			"display_name": user.DisplayName,
			"is_admin":     user.IsAdmin,
		},
	})
}

// UserUpdateRequest 用户更新请求结构
type UserUpdateRequest struct {
	DisplayName *string `json:"display_name,omitempty"`
	IsAdmin     *bool   `json:"is_admin,omitempty"`
	IsLocked    *bool   `json:"is_locked,omitempty"`
}

// GetUsers 获取用户列表
// @Summary 获取用户列表
// @Description 获取系统中所有用户的列表，支持分页和搜索
// @Tags 用户管理
// @Accept json
// @Produce json
// @Param keyword query string false "搜索关键字"
// @Param page query int false "页码，默认1"
// @Param pageSize query int false "每页数量，默认10"
// @Success 200 {object} map[string]interface{} "用户列表及分页信息"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 403 {object} map[string]string "需要管理员权限"
// @Failure 500 {object} map[string]string "获取用户列表失败"
// @Security BearerAuth
// @Router /auth/users [get]
func (uc *UserController) GetUsers(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// 获取分页参数
	pageStr := r.URL.Query().Get("page")
	pageSizeStr := r.URL.Query().Get("page_size")

	page := 1
	pageSize := 10

	if pageStr != "" {
		if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
			page = p
		}
	}

	if pageSizeStr != "" {
		if ps, err := strconv.Atoi(pageSizeStr); err == nil && ps > 0 && ps <= 100 {
			pageSize = ps
		}
	}

	offset := (page - 1) * pageSize

	// 查询用户列表
	var users []models.User
	var total int64

	// 计算总数
	uc.db.Model(&models.User{}).Count(&total)

	// 查询分页数据
	result := uc.db.Offset(offset).Limit(pageSize).Order("created_at DESC").Find(&users)
	if result.Error != nil {
		http.Error(w, "获取用户列表失败", http.StatusInternalServerError)
		return
	}

	// 构建响应
	response := struct {
		Data       []models.User `json:"data"`
		Total      int64         `json:"total"`
		Page       int           `json:"page"`
		PageSize   int           `json:"page_size"`
		TotalPages int           `json:"total_pages"`
	}{
		Data:       users,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: int((total + int64(pageSize) - 1) / int64(pageSize)),
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}

// UpdateUser 更新用户信息
// @Summary 更新用户信息
// @Description 更新指定用户的信息
// @Tags 用户管理
// @Accept json
// @Produce json
// @Param id path uint true "用户ID"
// @Param request body UserUpdateRequest true "更新用户请求"
// @Success 200 {object} models.User "用户信息更新成功"
// @Failure 400 {object} map[string]string "请求参数错误"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 403 {object} map[string]string "需要管理员权限"
// @Failure 404 {object} map[string]string "用户不存在"
// @Failure 500 {object} map[string]string "更新用户信息失败"
// @Security BearerAuth
// @Router /auth/users/{id} [put]
func (uc *UserController) UpdateUser(w http.ResponseWriter, r *http.Request, userID uint) {
	if r.Method != http.MethodPut {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// 获取用户
	var user models.User
	if err := uc.db.First(&user, userID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			http.Error(w, "用户不存在", http.StatusNotFound)
		} else {
			http.Error(w, "获取用户失败", http.StatusInternalServerError)
		}
		return
	}

	// 不允许修改自己的管理员权限
	requesterIDStr := r.Header.Get("X-User-ID")
	requesterID, _ := strconv.ParseUint(requesterIDStr, 10, 64)
	if uint(requesterID) == userID {
		var req UserUpdateRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "无效的请求数据", http.StatusBadRequest)
			return
		}

		// 不允许修改自己的管理员权限
		if req.IsAdmin != nil {
			http.Error(w, "不能修改自己的管理员权限", http.StatusForbidden)
			return
		}
	}

	// 解析请求
	var req UserUpdateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "无效的请求数据", http.StatusBadRequest)
		return
	}

	// 更新用户信息
	tx := uc.db.Begin()

	if req.DisplayName != nil {
		user.DisplayName = *req.DisplayName
	}

	if req.IsAdmin != nil && uint(requesterID) != userID {
		user.IsAdmin = *req.IsAdmin
	}

	if req.IsLocked != nil {
		if *req.IsLocked {
			// 锁定用户
			lockoutTime := time.Now().Add(24 * time.Hour) // 锁定24小时
			user.LockoutUntil = &lockoutTime
		} else {
			// 解锁用户
			user.ResetFailedAttempts()
		}
	}

	if err := tx.Save(&user).Error; err != nil {
		tx.Rollback()
		http.Error(w, "更新用户失败", http.StatusInternalServerError)
		return
	}

	tx.Commit()

	// 返回更新后的用户信息
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(user)
}

// DeleteUser 删除用户
// @Summary 删除用户
// @Description 删除指定用户账号
// @Tags 用户管理
// @Accept json
// @Produce json
// @Param id path uint true "用户ID"
// @Success 200 {object} map[string]string "用户删除成功"
// @Failure 401 {object} map[string]string "未授权访问"
// @Failure 403 {object} map[string]string "需要管理员权限"
// @Failure 404 {object} map[string]string "用户不存在"
// @Failure 500 {object} map[string]string "删除用户失败"
// @Security BearerAuth
// @Router /auth/users/{id} [delete]
func (uc *UserController) DeleteUser(w http.ResponseWriter, r *http.Request, userID uint) {
	if r.Method != http.MethodDelete {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// 不允许删除自己
	requesterIDStr := r.Header.Get("X-User-ID")
	requesterID, _ := strconv.ParseUint(requesterIDStr, 10, 64)
	if uint(requesterID) == userID {
		http.Error(w, "不能删除自己的账户", http.StatusForbidden)
		return
	}

	// 检查用户是否存在
	var user models.User
	if err := uc.db.First(&user, userID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			http.Error(w, "用户不存在", http.StatusNotFound)
		} else {
			http.Error(w, "获取用户失败", http.StatusInternalServerError)
		}
		return
	}

	// 不允许删除管理员用户
	if user.IsAdmin {
		http.Error(w, "不能删除管理员用户", http.StatusForbidden)
		return
	}

	// 删除用户（软删除）
	if err := uc.db.Delete(&user).Error; err != nil {
		http.Error(w, "删除用户失败", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "用户删除成功"})
}

// HandleUserRoutes 处理用户相关路由
// @Summary 处理用户相关路由
// @Description 根据请求路径和方法分发到对应的用户处理函数
// @Tags 用户管理
// @Security BearerAuth
// @Router /auth/{path} [post]
func (uc *UserController) HandleUserRoutes(w http.ResponseWriter, r *http.Request) {
	switch r.URL.Path {
	case "/api/auth/register":
		uc.Register(w, r)
	case "/api/auth/login":
		uc.Login(w, r)
	case "/api/auth/logout":
		uc.Logout(w, r)
	case "/api/auth/status":
		uc.CheckAuthStatus(w, r)
	case "/api/auth/invitations":
		switch r.Method {
		case http.MethodGet:
			uc.GetUnusedInvitations(w, r)
		case http.MethodPost:
			uc.CreateInvitationCodes(w, r)
		default:
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
		// 管理员用户管理路由
	case "/api/auth/users":
		// 获取用户列表需要管理员权限
		isAdmin := r.Header.Get("X-Is-Admin")
		if isAdmin != "true" {
			http.Error(w, "需要管理员权限", http.StatusForbidden)
			return
		}
		uc.GetUsers(w, r)
	default:
		// 处理单个用户的更新和删除
		if strings.HasPrefix(r.URL.Path, "/api/auth/users/") {
			// 检查管理员权限
			isAdmin := r.Header.Get("X-Is-Admin")
			if isAdmin != "true" {
				http.Error(w, "需要管理员权限", http.StatusForbidden)
				return
			}

			// 提取用户ID
			parts := strings.Split(r.URL.Path, "/")
			if len(parts) >= 5 {
				userIDStr := parts[4]
				userID, err := strconv.ParseUint(userIDStr, 10, 32)
				if err != nil {
					http.Error(w, "无效的用户ID", http.StatusBadRequest)
					return
				}

				switch r.Method {
				case http.MethodPut:
					uc.UpdateUser(w, r, uint(userID))
				case http.MethodDelete:
					uc.DeleteUser(w, r, uint(userID))
				default:
					http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
				}
				return
			}
		}
		http.NotFound(w, r)
	}
}

// generateRandomCode 生成随机邀请码
func generateRandomCode(length int) string {
	const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	random := rand.New(rand.NewSource(time.Now().UnixNano()))
	code := make([]byte, length)
	for i := range code {
		code[i] = charset[random.Intn(len(charset))]
	}
	return string(code)
}
