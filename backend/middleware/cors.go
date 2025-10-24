package middleware

import (
	"net/http"
)

// CORSMiddleware 处理跨域请求
func CORSMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// 允许所有来源 - 仅用于开发环境
		w.Header().Set("Access-Control-Allow-Origin", "*")
		// 允许的HTTP方法
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH")
		// 允许的请求头
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin")
		// 允许暴露的响应头
		w.Header().Set("Access-Control-Expose-Headers", "Content-Length, Content-Type, Authorization")
		// 允许凭证（如cookies）
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		// 预检请求结果缓存时间（秒）
		w.Header().Set("Access-Control-Max-Age", "86400")

		// 处理预检请求
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		// 继续处理请求
		next.ServeHTTP(w, r)
	})
}
