package models

import (
	"time"

	"gorm.io/gorm"
)

// Image 图片模型
type Image struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Filename    string    `gorm:"not null" json:"filename"`
	Filepath    string    `gorm:"not null" json:"filepath"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// AutoMigrate 自动迁移数据库结构
func AutoMigrate(db *gorm.DB) error {
	return db.AutoMigrate(&Image{})
}

// GetAllImages 获取所有图片
func GetAllImages(db *gorm.DB) ([]Image, error) {
	var images []Image
	err := db.Order("created_at DESC").Find(&images).Error
	return images, err
}

// GetImageByID 根据ID获取图片
func GetImageByID(db *gorm.DB, id uint) (*Image, error) {
	var image Image
	err := db.First(&image, id).Error
	if err != nil {
		return nil, err
	}
	return &image, nil
}

// CreateImage 创建新图片
func CreateImage(db *gorm.DB, image *Image) error {
	return db.Create(image).Error
}

// DeleteImage 删除图片
func DeleteImage(db *gorm.DB, id uint) error {
	return db.Delete(&Image{}, id).Error
}