package models

import (
	"gorm.io/gorm"
)

// Tag 标签模型
type Tag struct {
	ID    uint   `gorm:"primaryKey" json:"id"`
	Name  string `gorm:"uniqueIndex;not null" json:"name"`
	Images []Image `gorm:"many2many:image_tags;" json:"-"`
}

// GetOrCreateTag 获取或创建标签
func GetOrCreateTag(db *gorm.DB, name string) (*Tag, error) {
	var tag Tag
	result := db.Where("name = ?", name).First(&tag)
	if result.Error == gorm.ErrRecordNotFound {
		// 创建新标签
		tag = Tag{Name: name}
		if err := db.Create(&tag).Error; err != nil {
			return nil, err
		}
		return &tag, nil
	} else if result.Error != nil {
		return nil, result.Error
	}
	return &tag, nil
}

// GetTags 获取所有标签
func GetTags(db *gorm.DB) ([]Tag, error) {
	var tags []Tag
	err := db.Find(&tags).Error
	return tags, err
}

// GetTagsByImageID 根据图片ID获取标签
func GetTagsByImageID(db *gorm.DB, imageID uint) ([]Tag, error) {
	var tags []Tag
	err := db.Model(&Tag{}).Joins("JOIN image_tags ON image_tags.tag_id = tags.id").Where("image_tags.image_id = ?", imageID).Find(&tags).Error
	return tags, err
}