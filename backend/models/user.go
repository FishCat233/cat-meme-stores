package models

import (
	"errors"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// User 用户模型
// 代表系统中的用户实体，包含基本信息、认证信息和安全设置

type User struct {
	ID            uint           `gorm:"primaryKey" json:"id"`               // 用户唯一标识
	Username      string         `gorm:"uniqueIndex;size:50;not null" json:"username"` // 用户名
	DisplayName   string         `gorm:"size:100;not null" json:"display_name"`  // 显示名称
	PasswordHash  string         `gorm:"size:255;not null" json:"-"`          // 密码哈希值
	IsAdmin       bool           `gorm:"default:false" json:"is_admin"`        // 是否为管理员
	LastLogin     *time.Time     `json:"last_login"`                           // 最后登录时间
	FailedAttempts int          `gorm:"default:0" json:"failed_attempts"`      // 失败登录尝试次数
	LockoutUntil  *time.Time    `json:"lockout_until"`                          // 账户锁定时间
	CreatedAt     time.Time      `json:"created_at"`                            // 创建时间
	UpdatedAt     time.Time      `json:"updated_at"`                            // 更新时间
	DeletedAt     gorm.DeletedAt `gorm:"index" json:"-"`                      // 软删除标记
}

// InvitationCode 邀请码模型
// 用于新用户注册时的邀请验证机制

type InvitationCode struct {
	ID        uint      `gorm:"primaryKey" json:"id"`                // 邀请码唯一标识
	Code      string    `gorm:"uniqueIndex;size:50;not null" json:"code"`  // 邀请码字符串
	IsUsed    bool      `gorm:"default:false" json:"is_used"`        // 是否已使用
	CreatedAt time.Time `json:"created_at"`                           // 创建时间
	UsedBy    *uint     `json:"used_by"`                              // 使用用户ID
}

// Claims JWT声明结构
// 用于JWT令牌中的用户身份信息存储

type Claims struct {
	UserID    uint   `json:"user_id"`    // 用户ID
	Username  string `json:"username"`   // 用户名
	IsAdmin   bool   `json:"is_admin"`   // 是否为管理员
	jwt.RegisteredClaims                  // JWT标准声明
}

// SetPassword 设置用户密码（加密）
func (u *User) SetPassword(password string) error {
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	u.PasswordHash = string(hashedPassword)
	return nil
}

// CheckPassword 验证密码
func (u *User) CheckPassword(password string) bool {
	err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(password))
	return err == nil
}

// IncrementFailedAttempts 增加失败登录尝试次数
func (u *User) IncrementFailedAttempts() {
	u.FailedAttempts++
	// 5次失败后锁定15分钟
	if u.FailedAttempts >= 5 {
		lockoutTime := time.Now().Add(15 * time.Minute)
		u.LockoutUntil = &lockoutTime
	}
}

// ResetFailedAttempts 重置失败登录尝试次数
func (u *User) ResetFailedAttempts() {
	u.FailedAttempts = 0
	u.LockoutUntil = nil
}

// IsLockedOut 检查用户是否被锁定
func (u *User) IsLockedOut() bool {
	if u.LockoutUntil == nil {
		return false
	}
	return u.LockoutUntil.After(time.Now())
}

// CreateUser 创建新用户
func CreateUser(db *gorm.DB, username, displayName, password string, isAdmin bool, invitationCode *string) (*User, error) {
	// 普通用户需要邀请码
	if !isAdmin && invitationCode == nil {
		return nil, errors.New("普通用户注册需要邀请码")
	}

	// 验证邀请码
	if !isAdmin && invitationCode != nil {
		var code InvitationCode
		if err := db.Where("code = ? AND is_used = ?", *invitationCode, false).First(&code).Error; err != nil {
			return nil, errors.New("无效的邀请码")
		}

		// 事务开始
		tx := db.Begin()

		// 创建用户
		user := User{
			Username:    username,
			DisplayName: displayName,
			IsAdmin:     false,
		}

		if err := user.SetPassword(password); err != nil {
			tx.Rollback()
			return nil, err
		}

		if err := tx.Create(&user).Error; err != nil {
			tx.Rollback()
			return nil, err
		}

		// 标记邀请码为已使用
		code.IsUsed = true
		code.UsedBy = &user.ID
		if err := tx.Save(&code).Error; err != nil {
			tx.Rollback()
			return nil, err
		}

		tx.Commit()
		return &user, nil
	}

	// 创建管理员用户（不需要邀请码）
	user := User{
		Username:    username,
		DisplayName: displayName,
		IsAdmin:     true,
	}

	if err := user.SetPassword(password); err != nil {
		return nil, err
	}

	if err := db.Create(&user).Error; err != nil {
		return nil, err
	}

	return &user, nil
}

// GetUserByUsername 根据用户名获取用户
func GetUserByUsername(db *gorm.DB, username string) (*User, error) {
	var user User
	err := db.Where("username = ?", username).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

// GetUserByID 根据ID获取用户
func GetUserByID(db *gorm.DB, id uint) (*User, error) {
	var user User
	err := db.First(&user, id).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

// CreateInvitationCode 创建邀请码
func CreateInvitationCode(db *gorm.DB, code string) (*InvitationCode, error) {
	invitation := InvitationCode{
		Code: code,
	}

	if err := db.Create(&invitation).Error; err != nil {
		return nil, err
	}

	return &invitation, nil
}

// GetUnusedInvitationCodes 获取未使用的邀请码
func GetUnusedInvitationCodes(db *gorm.DB) ([]InvitationCode, error) {
	var codes []InvitationCode
	err := db.Where("is_used = ?", false).Find(&codes).Error
	return codes, err
}