package middleware

import (
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/FishCat233/cat-memes-stores/config"
	"github.com/FishCat233/cat-memes-stores/models"
	"github.com/golang-jwt/jwt/v5"
)

// 中间件包提供认证和权限管理功能
// 包括JWT令牌生成、验证、用户认证和管理员权限检查

// getJWTSecret 从配置获取JWT密钥
// 返回:
//   - []byte: JWT密钥的字节数组
func getJWTSecret() []byte {
	secret := config.GetJWTSecret()
	return []byte(secret)
}

// JWTAuthMiddleware JWT认证中间件（从cookie获取token）
// 验证请求中的JWT令牌，并将用户信息存储到请求头中
// 参数:
//   - next: 下一个处理函数
// 返回:
//   - http.HandlerFunc: 包装后的处理函数
func JWTAuthMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// 从cookie中获取token
		tokenString, err := r.Cookie("auth_token")
		if err != nil || tokenString.Value == "" {
			http.Error(w, "未提供认证信息", http.StatusUnauthorized)
			return
		}

		claims, err := validateToken(tokenString.Value)
		if err != nil {
			http.Error(w, "无效的token: "+err.Error(), http.StatusUnauthorized)
			return
		}

		// 将用户信息存储到请求上下文中
		r.Header.Set("X-User-ID", fmt.Sprintf("%d", claims.UserID))
		r.Header.Set("X-Username", claims.Username)
		isAdminStr := "false"
		if claims.IsAdmin {
			isAdminStr = "true"
		}
		r.Header.Set("X-Is-Admin", isAdminStr)

		// 继续处理请求
		next(w, r)
	}
}

// AdminRequiredMiddleware 管理员权限中间件
// 检查请求是否来自管理员用户，仅允许管理员访问受保护的资源
// 参数:
//   - next: 下一个处理函数
// 返回:
//   - http.HandlerFunc: 包装后的处理函数
func AdminRequiredMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		isAdmin := r.Header.Get("X-Is-Admin")
		if isAdmin != "true" {
			http.Error(w, "需要管理员权限", http.StatusForbidden)
			return
		}
		// 继续处理请求
		next(w, r)
	}
}

// GenerateToken 生成JWT令牌
// 根据用户信息生成JWT令牌，用于用户认证
// 参数:
//   - userID: 用户ID
//   - username: 用户名
//   - isAdmin: 是否为管理员
// 返回:
//   - string: 生成的JWT令牌
//   - error: 错误信息（如果有）
func GenerateToken(userID uint, username string, isAdmin bool) (string, error) {
	expirationTime := time.Now().Add(config.GetJWTExpiration() * time.Hour) // 从配置获取过期时间
	claims := &models.Claims{
		UserID:   userID,
		Username: username,
		IsAdmin:  isAdmin,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(expirationTime),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			Issuer:    "cat-memes-stores",
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString(getJWTSecret())
	return tokenString, err
}

// validateToken 验证JWT令牌
// 验证JWT令牌的有效性并解析其中的声明
// 参数:
//   - tokenString: JWT令牌字符串
// 返回:
//   - *models.Claims: 令牌中的声明
//   - error: 错误信息（如果有）
func validateToken(tokenString string) (*models.Claims, error) {
	claims := &models.Claims{}

	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		// 验证签名方法
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return getJWTSecret(), nil
	})

	if err != nil {
		return nil, err
	}

	if !token.Valid {
		return nil, errors.New("无效的token")
	}

	return claims, nil
}

// GetCurrentUser 从请求中获取当前用户
// 从请求头中获取用户ID，并从数据库中查询用户信息
// 参数:
//   - r: HTTP请求
// 返回:
//   - *models.User: 当前用户信息
//   - error: 错误信息（如果有）
func GetCurrentUser(r *http.Request) (*models.User, error) {
	userIDStr := r.Header.Get("X-User-ID")
	if userIDStr == "" {
		return nil, errors.New("未找到用户信息")
	}

	var userID uint
	if _, err := fmt.Sscanf(userIDStr, "%d", &userID); err != nil {
		return nil, errors.New("用户ID格式错误")
	}

	db := config.GetDB()
	user, err := models.GetUserByID(db, userID)
	if err != nil {
		return nil, err
	}

	return user, nil
}
