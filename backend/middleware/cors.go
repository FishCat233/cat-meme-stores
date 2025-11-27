package middleware

import (
	"net/http"
)

// CORSMiddleware 处理跨域请求中间件
// 配置跨域资源共享的HTTP头，允许前端应用与API进行安全通信
// 参数:
//   - next: 下一个HTTP处理器
// 返回:
//   - http.Handler: 包装后的HTTP处理器
func CORSMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// 对于带凭证的请求，不能使用通配符*，必须指定具体域名
		origin := r.Header.Get("Origin")
		// 在开发环境中允许所有来源，生产环境中应该严格限制
		if origin != "" {
			w.Header().Set("Access-Control-Allow-Origin", origin) // 设置允许的来源
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "*") // 允许所有来源（开发环境）
		}
		// 允许的HTTP方法
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH")
		// 允许的请求头
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin, X-User-ID, X-Username, X-Is-Admin")
		// 允许暴露的响应头
		w.Header().Set("Access-Control-Expose-Headers", "Content-Length, Content-Type, Authorization, X-User-ID, X-Username, X-Is-Admin")
		// 允许凭证（如cookies）
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		// 预检请求结果缓存时间（秒）
		w.Header().Set("Access-Control-Max-Age", "86400")

		// 处理预检请求
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusNoContent) // 返回204 No Content
			return
		}

		// 继续处理请求
		next.ServeHTTP(w, r)
	})
}
