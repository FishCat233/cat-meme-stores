package controllers

import (
	"encoding/json"
	"errors"
	"math/rand"
	"net/http"
	"strconv"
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
type RegisterRequest struct {
	Username       string  `json:"username"`
	DisplayName    string  `json:"display_name"`
	Password       string  `json:"password"`
	InvitationCode *string `json:"invitation_code,omitempty"`
}

// LoginRequest 登录请求结构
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

// CreateAdmin 创建管理员用户（仅通过后端调用，用于初始化）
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

// CreateInvitationCodes 创建邀请码（管理员功能）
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

// GetUnusedInvitations 获取未使用的邀请码（管理员功能）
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

// CheckAuthStatus 检查认证状态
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

// HandleUserRoutes 处理用户相关路由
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
	default:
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
