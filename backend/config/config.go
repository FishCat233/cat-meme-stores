package config

import (
	"fmt"
	"log"
	"os"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// DB 全局数据库连接
var DB *gorm.DB

// 环境变量配置
var EnvVars = map[string]string{
	"JWT_SECRET": "",
}

// LoadEnvironment 加载环境变量
func LoadEnvironment() {
	// 遍历环境变量配置，从系统环境变量中加载值
	for key := range EnvVars {
		value := os.Getenv(key)
		if value != "" {
			EnvVars[key] = value
		}
	}

	log.Println("环境变量加载完成")
}

// GetEnv 获取环境变量值，如果不存在则返回默认值
func GetEnv(key, defaultValue string) string {
	if value, exists := EnvVars[key]; exists && value != "" {
		return value
	}
	return defaultValue
}

// InitDB 初始化数据库连接
func InitDB(dbPath string) error {
	// 确保数据库文件所在目录存在
	dbDir := "."
	if err := os.MkdirAll(dbDir, 0755); err != nil {
		return fmt.Errorf("创建数据库目录失败: %w", err)
	}

	// 配置GORM日志
	newLogger := logger.New(
		log.New(os.Stdout, "\r\n", log.LstdFlags),
		logger.Config{
			LogLevel: logger.Info,
		},
	)

	// 连接数据库
	db, err := gorm.Open(sqlite.Open(dbPath), &gorm.Config{
		Logger: newLogger,
	})
	if err != nil {
		return fmt.Errorf("连接数据库失败: %w", err)
	}

	DB = db
	log.Println("数据库连接成功")
	return nil
}

// GetDB 获取数据库连接
func GetDB() *gorm.DB {
	return DB
}
