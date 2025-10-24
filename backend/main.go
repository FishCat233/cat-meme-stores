package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/FishCat233/cat-memes-stores/config"
	"github.com/FishCat233/cat-memes-stores/controllers"
	"github.com/FishCat233/cat-memes-stores/middleware"
	"github.com/FishCat233/cat-memes-stores/models"
)

func main() {
	// 确保uploads目录存在
	if err := os.MkdirAll("uploads", 0755); err != nil {
		log.Fatalf("创建uploads目录失败: %v\n", err)
	}

	// 初始化数据库
	if err := config.InitDB("images.db"); err != nil {
		log.Fatalf("初始化数据库失败: %v\n", err)
	}

	// 自动迁移数据库结构
	if err := models.AutoMigrate(config.GetDB()); err != nil {
		log.Fatalf("数据库迁移失败: %v\n", err)
	}

	// 创建控制器实例
	imageController := controllers.NewImageController(config.GetDB())

	// 设置路由
	handler := setupRoutes(imageController)

	// 配置服务器
	server := &http.Server{
		Addr:         ":8080",
		Handler:      handler,
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	log.Println("服务器启动在 http://localhost:8080")
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("启动服务器失败: %v\n", err)
	}
}

// setupRoutes 设置路由
func setupRoutes(imageController *controllers.ImageController) http.Handler {
	mux := http.NewServeMux()

	// 添加CORS中间件
	handler := middleware.CORSMiddleware(mux)

	// 健康检查
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})

	// 图片相关路由
	mux.HandleFunc("/api/images", imageController.HandleImages)
	mux.HandleFunc("/api/images/", imageController.HandleImageByID) // 处理单个图片
	// 标签相关路由
	mux.HandleFunc("/api/tags", imageController.GetTags)

	// 静态文件服务，用于访问上传的图片
	mux.Handle("/uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir("uploads"))))

	return handler
}
