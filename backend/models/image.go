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
	Tags        []Tag     `gorm:"many2many:image_tags;" json:"tags,omitempty"`
}

// AutoMigrate 自动迁移数据库结构
func AutoMigrate(db *gorm.DB) error {
	return db.AutoMigrate(&Image{}, &Tag{})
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
	// 先删除关联关系
	if err := db.Model(&Image{}).Where("id = ?", id).Association("Tags").Clear(); err != nil {
		return err
	}
	// 删除图片
	return db.Delete(&Image{}, id).Error
}

// SearchImages 根据关键词和标签搜索图片
func SearchImages(db *gorm.DB, keyword string, tagName string) ([]Image, error) {
	var images []Image
	query := db.Model(&Image{})

	// 添加关键词搜索（标题和描述）
	if keyword != "" {
		query = query.Where("title LIKE ? OR description LIKE ?", "%"+keyword+"%", "%"+keyword+"%")
	}

	// 添加标签搜索
	if tagName != "" {
		query = query.Joins("JOIN image_tags ON image_tags.image_id = images.id").Joins("JOIN tags ON tags.id = image_tags.tag_id").Where("tags.name = ?", tagName).Group("images.id")
	}

	// 预加载标签信息
	err := query.Preload("Tags").Order("created_at DESC").Find(&images).Error
	return images, err
}

// AddTagsToImage 为图片添加标签
func AddTagsToImage(db *gorm.DB, imageID uint, tagNames []string) error {
	// 获取图片
	var image Image
	if err := db.First(&image, imageID).Error; err != nil {
		return err
	}

	// 获取或创建标签
	var tags []Tag
	for _, name := range tagNames {
		tag, err := GetOrCreateTag(db, name)
		if err != nil {
			return err
		}
		tags = append(tags, *tag)
	}

	// 添加标签关联
	return db.Model(&image).Association("Tags").Append(&tags)
}

// UpdateImageWithTags 更新图片及其标签
func UpdateImageWithTags(db *gorm.DB, image *Image, tagNames []string) error {
	return db.Transaction(func(tx *gorm.DB) error {
		// 更新图片信息
		if err := tx.Save(image).Error; err != nil {
			return err
		}

		// 清除现有标签
		if err := tx.Model(image).Association("Tags").Clear(); err != nil {
			return err
		}

		// 添加新标签
		if len(tagNames) > 0 {
			if err := AddTagsToImage(tx, image.ID, tagNames); err != nil {
				return err
			}
		}

		// 重新加载标签信息
		return tx.Preload("Tags").First(image, image.ID).Error
	})
}