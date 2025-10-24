package middleware

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/FishCat233/cat-memes-stores/config"
	"github.com/FishCat233/cat-memes-stores/models"
	"github.com/golang-jwt/jwt/v5"
)

// 从环境变量获取JWT密钥，如果不存在则使用默认值
func getJWTSecret() []byte {
	secret := config.GetEnv("JWT_SECRET", "your-secret-key")
	return []byte(secret)
}

// JWTAuthMiddleware JWT认证中间件
func JWTAuthMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" {
			http.Error(w, "未提供认证信息", http.StatusUnauthorized)
			return
		}

		// 检查Bearer前缀
		parts := strings.SplitN(authHeader, " ", 2)
		if !(len(parts) == 2 && parts[0] == "Bearer") {
			http.Error(w, "认证格式无效", http.StatusUnauthorized)
			return
		}

		tokenString := parts[1]
		claims, err := validateToken(tokenString)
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
func GenerateToken(userID uint, username string, isAdmin bool) (string, error) {
	expirationTime := time.Now().Add(24 * time.Hour) // 24小时过期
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
