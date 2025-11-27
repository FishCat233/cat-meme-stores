package models

import (
	"time"

	"gorm.io/gorm"
)

// Image 图片模型
// 代表系统中的图片实体，包含图片元数据和关联信息

type Image struct {
	ID          uint      `gorm:"primaryKey" json:"id"`                // 图片唯一标识
	Filename    string    `gorm:"not null" json:"filename"`            // 图片文件名
	Filepath    string    `gorm:"not null" json:"filepath"`            // 图片文件路径
	Title       string    `json:"title"`                               // 图片标题
	Description string    `json:"description"`                         // 图片描述
	CreatedAt   time.Time `json:"created_at"`                          // 创建时间
	UpdatedAt   time.Time `json:"updated_at"`                          // 更新时间
	Tags        []Tag     `gorm:"many2many:image_tags;" json:"tags,omitempty"` // 图片标签关联
}

// MigrateImages 迁移图片相关表结构
func MigrateImages(db *gorm.DB) error {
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
	err := db.Preload("Tags").First(&image, id).Error
	if err != nil {
		return nil, err
	}
	return &image, nil
}

// GetImageWithActivity 获取图片并记录查看活动
func GetImageWithActivity(db *gorm.DB, id uint, userID uint, ipAddress string) (*Image, error) {
	image, err := GetImageByID(db, id)
	if err != nil {
		return nil, err
	}

	// 异步记录查看活动（不影响主流程）
	go func() {
		details := "查看图片: " + image.Title
		CreateActivity(db, id, userID, ActivityView, details, ipAddress)
	}()

	return image, nil
}

// CreateImage 创建新图片
func CreateImage(db *gorm.DB, image *Image, userID uint, ipAddress string) error {
	return db.Transaction(func(tx *gorm.DB) error {
		// 创建图片
		if err := tx.Create(image).Error; err != nil {
			return err
		}

		// 记录操作
		details := "创建图片: " + image.Title
		if err := CreateActivity(tx, image.ID, userID, ActivityCreate, details, ipAddress); err != nil {
			return err
		}

		return nil
	})
}

// DeleteImage 删除图片
func DeleteImage(db *gorm.DB, id uint, userID uint, ipAddress string) error {
	return db.Transaction(func(tx *gorm.DB) error {
		// 获取图片信息用于记录
		image, err := GetImageByID(tx, id)
		if err != nil {
			return err
		}

		// 先删除关联关系
		if err := tx.Model(&Image{}).Where("id = ?", id).Association("Tags").Clear(); err != nil {
			return err
		}

		// 删除图片
		if err := tx.Delete(&Image{}, id).Error; err != nil {
			return err
		}

		// 记录操作
		details := "删除图片: " + image.Title
		if err := CreateActivity(tx, id, userID, ActivityDelete, details, ipAddress); err != nil {
			return err
		}

		return nil
	})
}

// SearchImages 根据关键词和标签搜索图片
func SearchImages(db *gorm.DB, keyword string, tagName string) ([]Image, error) {
	var images []Image
	query := buildSearchQuery(db, keyword, tagName)

	// 预加载标签信息
	err := query.Preload("Tags").Order("created_at DESC").Find(&images).Error
	return images, err
}

// SearchImagesCount 统计搜索结果的总数
func SearchImagesCount(db *gorm.DB, keyword string, tagName string, total *int64) error {
	query := buildSearchQuery(db, keyword, tagName)
	return query.Count(total).Error
}

// buildSearchQuery 构建搜索查询
func buildSearchQuery(db *gorm.DB, keyword string, tagName string) *gorm.DB {
	query := db.Model(&Image{})

	// 添加关键词搜索（标题和描述）
	if keyword != "" {
		query = query.Where("title LIKE ? OR description LIKE ?", "%"+keyword+"%", "%"+keyword+"%")
	}

	// 添加标签搜索
	if tagName != "" {
		query = query.Joins("JOIN image_tags ON image_tags.image_id = images.id").Joins("JOIN tags ON tags.id = image_tags.tag_id").Where("tags.name = ?", tagName)
		// 注意：GROUP BY在Count()时不需要，会在SearchImagesPaged中处理
	}

	return query
}

// SearchImagesPaged 获取分页的搜索结果
func SearchImagesPaged(db *gorm.DB, keyword string, tagName string, pageSize int, offset int) ([]Image, error) {
	var images []Image
	query := buildSearchQuery(db, keyword, tagName)

	// 如果有标签搜索，需要添加GROUP BY以避免重复结果
	if tagName != "" {
		query = query.Group("images.id")
	}

	// 预加载标签信息并分页
	err := query.Preload("Tags").Order("created_at DESC").Limit(pageSize).Offset(offset).Find(&images).Error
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
func UpdateImageWithTags(db *gorm.DB, image *Image, tagNames []string, userID uint, ipAddress string) error {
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
		tagDetails := ""
		if len(tagNames) > 0 {
			if err := AddTagsToImage(tx, image.ID, tagNames); err != nil {
				return err
			}
			// 构建标签详情
			for i, tagName := range tagNames {
				if i == 0 {
					tagDetails = "，标签: " + tagName
				} else {
					tagDetails += ", " + tagName
				}
			}
		}

		// 重新加载标签信息
		if err := tx.Preload("Tags").First(image, image.ID).Error; err != nil {
			return err
		}

		// 记录操作
		details := "更新图片: " + image.Title + tagDetails
		if err := CreateActivity(tx, image.ID, userID, ActivityUpdate, details, ipAddress); err != nil {
			return err
		}

		return nil
	})
}
