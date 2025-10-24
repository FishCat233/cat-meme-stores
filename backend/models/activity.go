package models

import (
	"time"

	"gorm.io/gorm"
)

// ActivityType 操作类型枚举
type ActivityType string

const (
	ActivityCreate  ActivityType = "create"
	ActivityUpdate  ActivityType = "update"
	ActivityDelete  ActivityType = "delete"
	ActivityView    ActivityType = "view"
	ActivityTagAdd  ActivityType = "tag_add"
	ActivityTagRemove ActivityType = "tag_remove"
)

// ImageActivity 图片操作记录模型
type ImageActivity struct {
	ID        uint         `gorm:"primaryKey" json:"id"`
	ImageID   uint         `gorm:"index;not null" json:"image_id"`
	Image     *Image       `gorm:"foreignKey:ImageID" json:"image,omitempty"`
	UserID    uint         `gorm:"index;not null" json:"user_id"`
	User      *User        `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Type      ActivityType `gorm:"size:20;not null" json:"type"`
	Details   string       `gorm:"size:500" json:"details"` // 操作详情
	IPAddress string       `gorm:"size:50" json:"ip_address"`
	CreatedAt time.Time    `json:"created_at"`
}

// CreateActivity 创建操作记录
func CreateActivity(db *gorm.DB, imageID, userID uint, activityType ActivityType, details, ipAddress string) error {
	activity := ImageActivity{
		ImageID:   imageID,
		UserID:    userID,
		Type:      activityType,
		Details:   details,
		IPAddress: ipAddress,
	}
	return db.Create(&activity).Error
}

// GetImageActivities 获取图片的操作记录
func GetImageActivities(db *gorm.DB, imageID uint, limit, offset int) ([]ImageActivity, error) {
	var activities []ImageActivity
	query := db.Where("image_id = ?", imageID).Order("created_at DESC")
	
	if limit > 0 {
		query = query.Limit(limit)
	}
	if offset > 0 {
		query = query.Offset(offset)
	}
	
	err := query.Preload("User").Find(&activities).Error
	return activities, err
}

// GetUserActivities 获取用户的操作记录
func GetUserActivities(db *gorm.DB, userID uint, limit, offset int) ([]ImageActivity, error) {
	var activities []ImageActivity
	query := db.Where("user_id = ?", userID).Order("created_at DESC")
	
	if limit > 0 {
		query = query.Limit(limit)
	}
	if offset > 0 {
		query = query.Offset(offset)
	}
	
	err := query.Preload("Image").Preload("Image.Tags").Find(&activities).Error
	return activities, err
}

// MigrateActivities 迁移活动相关表结构
func MigrateActivities(db *gorm.DB) error {
	return db.AutoMigrate(&ImageActivity{})
}