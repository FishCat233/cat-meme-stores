package config

import (
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"

	"github.com/spf13/viper"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// Config 应用配置结构体
type Config struct {
	Server   ServerConfig   `mapstructure:"server"`
	Database DatabaseConfig `mapstructure:"database"`
	JWT      JWTConfig      `mapstructure:"jwt"`
	Static   StaticConfig   `mapstructure:"static"`
}

// ServerConfig 服务器配置
type ServerConfig struct {
	Port         string        `mapstructure:"port"`
	ReadTimeout  time.Duration `mapstructure:"read_timeout"`
	WriteTimeout time.Duration `mapstructure:"write_timeout"`
	IdleTimeout  time.Duration `mapstructure:"idle_timeout"`
}

// DatabaseConfig 数据库配置
type DatabaseConfig struct {
	Path string `mapstructure:"path"`
}

// JWTConfig JWT配置
type JWTConfig struct {
	Secret     string        `mapstructure:"secret"`
	Expiration time.Duration `mapstructure:"expiration"`
}

// StaticConfig 静态文件配置
type StaticConfig struct {
	UploadDir string `mapstructure:"upload_dir"`
}

// DB 全局数据库连接
var DB *gorm.DB

// AppConfig 全局配置
var AppConfig Config

// LoadConfig 加载配置文件
func LoadConfig() error {
	// 设置Viper
	viper.SetConfigName("config")
	viper.SetConfigType("toml")
	viper.AddConfigPath(".")
	viper.AddConfigPath("config")

	// 读取环境变量
	viper.AutomaticEnv()

	// 读取配置文件
	if err := viper.ReadInConfig(); err != nil {
		if _, ok := err.(viper.ConfigFileNotFoundError); ok {
			// 配置文件不存在，使用默认值
			log.Println("配置文件未找到，使用默认值")
			SetDefaultConfig()
		} else {
			// 配置文件存在但解析错误
			return fmt.Errorf("读取配置文件错误: %w", err)
		}
	}

	// 将配置解析到结构体
	if err := viper.Unmarshal(&AppConfig); err != nil {
		return fmt.Errorf("解析配置错误: %w", err)
	}

	// 设置默认值
	SetDefaultConfig()

	log.Println("配置加载完成")
	return nil
}

// SetDefaultConfig 设置默认配置
func SetDefaultConfig() {
	// 服务器默认配置
	viper.SetDefault("server.port", ":8080")
	viper.SetDefault("server.read_timeout", 30)
	viper.SetDefault("server.write_timeout", 30)
	viper.SetDefault("server.idle_timeout", 60)

	// 数据库默认配置
	viper.SetDefault("database.path", "images.db")

	// JWT默认配置
	viper.SetDefault("jwt.secret", "default-secret-key")
	viper.SetDefault("jwt.expiration", 24)

	// 静态文件默认配置
	viper.SetDefault("static.upload_dir", "static/uploads")
}

// GetJWTSecret 获取JWT密钥
func GetJWTSecret() string {
	return viper.GetString("jwt.secret")
}

// GetJWTExpiration 获取JWT过期时间（小时）
func GetJWTExpiration() time.Duration {
	return viper.GetDuration("jwt.expiration")
}

// GetUploadDir 获取上传目录
func GetUploadDir() string {
	return viper.GetString("static.upload_dir")
}

// InitDB 初始化数据库连接
func InitDB() error {
	// 确保数据库文件所在目录存在
	dbPath := viper.GetString("database.path")
	dbDir := filepath.Dir(dbPath)
	if dbDir != "." {
		if err := os.MkdirAll(dbDir, 0755); err != nil {
			return fmt.Errorf("创建数据库目录失败: %w", err)
		}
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

// GetServerConfig 获取服务器配置
func GetServerConfig() ServerConfig {
	return AppConfig.Server
}
