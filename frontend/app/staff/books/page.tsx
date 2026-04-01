'use client'

import { useEffect, useMemo, useState, useRef } from 'react'
import Link from 'next/link'
import {
  getStaffBooks,
  createBook,
  updateBook,
  submitBookForApproval,
  cancelBookSubmission,
  cancelBookPublication,
  uploadBookPdf,
  uploadBookCover,
  getCurrentUser,
  getAllActiveTags,
  getLecturers,
  type StaffBook,
  type StaffBookApprovalStatus,
  type CreateBookRequest,
  type UpdateBookRequest,
  type User,
  type AdminTag,
  type Lecturer,
} from '@/lib/api'
import { Card, CardBody, CardHeader, ErrorBanner, Modal, PageHeader, Pill, PrimaryButton, SecondaryButton } from '@/components/staff/StaffUI'
import { PAGINATION_PAGE_SIZE } from '@/lib/constants'
import Image from 'next/image'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

function coverUrl(path: string | undefined): string {
  if (!path) return ''
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`
}

type LayoutMode = 'grid' | 'list' | 'detail'

function statusTone(s: StaffBookApprovalStatus) {
  if (s === 'APPROVED') return 'emerald'
  if (s === 'PENDING') return 'amber'
  if (s === 'REJECTED') return 'red'
  if (s === 'UPDATE_REQUIRED') return 'orange'
  return 'slate'
}

interface TagSelectorProps {
  selectedTags: string[];
  onChange: (tags: string[]) => void;
  disabled?: boolean;
}

function TagSelector({ selectedTags, onChange, disabled }: TagSelectorProps) {
  const [availableTags, setAvailableTags] = useState<AdminTag[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Don't load tags if disabled (VIEW mode)
    if (disabled) {
      setLoading(false)
      return
    }

    const loadTags = async () => {
      try {
        setLoading(true)
        setError(null)
        const tags = await getAllActiveTags()
        setAvailableTags(tags)
      } catch (e: any) {
        setError(e?.message || 'Không thể tải nhãn')
        setAvailableTags([])
      } finally {
        setLoading(false)
      }
    }
    loadTags()
  }, [disabled])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const filteredTags = useMemo(() => {
    const query = searchQuery.toLowerCase().trim()
    if (!query) return availableTags
    
    return availableTags.filter(tag => 
      tag.name.toLowerCase().includes(query) ||
      tag.type.toLowerCase().includes(query)
    )
  }, [availableTags, searchQuery])

  const handleAddTag = (tagName: string) => {
    if (!selectedTags.includes(tagName)) {
      onChange([...selectedTags, tagName])
    }
    setSearchQuery('')
    setShowDropdown(false)
  }

  const handleRemoveTag = (tagName: string) => {
    onChange(selectedTags.filter(t => t !== tagName))
  }

  const unselectedTags = filteredTags.filter(tag => !selectedTags.includes(tag.name))

  return (
    <div className="space-y-3">
      {/* Selected Tags */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedTags.map(tagName => {
            const tag = availableTags.find(t => t.name === tagName)
            return (
              <div
                key={tagName}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-semibold ${
                  disabled 
                    ? 'bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                    : 'bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                }`}
              >
                <span>{tagName}</span>
                {tag && !disabled && (
                  <span className="text-xs opacity-70">({tag.type})</span>
                )}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tagName)}
                    className="hover:text-blue-900 dark:hover:text-blue-200 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Search Input */}
      {!disabled && (
        <div className="relative" ref={dropdownRef}>
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setShowDropdown(true)
              }}
              onFocus={() => setShowDropdown(true)}
              placeholder={loading ? "Đang tải nhãn..." : "Tìm và thêm nhãn..."}
              disabled={loading || disabled}
              className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 pr-10 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 disabled:opacity-60"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <svg className="w-5 h-5 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Dropdown */}
          {showDropdown && !loading && (
            <div className="absolute z-10 w-full mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-lg max-h-60 overflow-y-auto">
              {error ? (
                <div className="p-4 text-center text-sm text-red-600 dark:text-red-400 font-semibold">
                  {error}
                </div>
              ) : unselectedTags.length === 0 ? (
                <div className="p-4 text-center text-sm text-slate-500 dark:text-slate-400 font-semibold">
                  {searchQuery ? 'Không có nhãn khớp tìm kiếm' : 'Đã chọn hết nhãn có sẵn'}
                </div>
              ) : (
                <div className="py-2">
                  {unselectedTags.map(tag => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => handleAddTag(tag.name)}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{tag.name}</span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded">
                          {tag.type}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300">
                        Dùng {tag.usage_count} lần
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Help Text */}
      <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold">
        {disabled 
          ? 'Chế độ xem: nhãn chỉ đọc' 
          : `Đã chọn ${selectedTags.length} nhãn • Chọn thêm từ danh sách hoặc tìm kiếm`
        }
      </p>
    </div>
  )
}

export default function StaffBooksPage() {
  const [books, setBooks] = useState<StaffBook[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState<User | null>(null)

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | StaffBookApprovalStatus>('ALL')
  const [showArchived, setShowArchived] = useState(false)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('grid')

  const [selected, setSelected] = useState<StaffBook | null>(null)
  const [modalMode, setModalMode] = useState<'VIEW' | 'CREATE' | 'EDIT'>('VIEW')
  const [open, setOpen] = useState(false)
  
  // Feedback modal for rejected/update required books (deprecated - now using action modal)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false)
  // Access Control modal
  const [accessControlModalOpen, setAccessControlModalOpen] = useState(false)
  const [accessControlVisibility, setAccessControlVisibility] = useState<'PRIVATE' | 'GLOBAL'>('GLOBAL')
  const [accessControlSaving, setAccessControlSaving] = useState(false)
  // Action modal for rejected/update required/cancelled books (semi-editable)
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [actionModalBook, setActionModalBook] = useState<StaffBook | null>(null)
  const [actionModalEditing, setActionModalEditing] = useState(false)
  const [actionModalEditData, setActionModalEditData] = useState<{
    title: string
    description: string
    tags: string[]
  } | null>(null)
  // Upload new version modal
  const [uploadVersionModalOpen, setUploadVersionModalOpen] = useState(false)
  const [newVersionPdfFile, setNewVersionPdfFile] = useState<File | null>(null)
  const [newVersionPdfUploading, setNewVersionPdfUploading] = useState(false)
  const [newVersionPdfDragActive, setNewVersionPdfDragActive] = useState(false)
  const newVersionPdfInputRef = useRef<HTMLInputElement>(null)
  const [newVersionData, setNewVersionData] = useState<{
    title: string
    price_vnd: number
    description: string
    tags: string[]
  } | null>(null)
  const [showComparison, setShowComparison] = useState(false)

  // Form state for Add Book modal
  const [formData, setFormData] = useState<Omit<CreateBookRequest, 'author_ids'>>({
    title: '',
    tags: [],
    type: 'Main',
    price_vnd: 0,
    description: '',
    file_url: '',
    cover_image: '',
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [formLoading, setFormLoading] = useState(false)
  
  // File upload state
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [pdfUploading, setPdfUploading] = useState(false)
  const [coverUploading, setCoverUploading] = useState(false)
  const [pdfDragActive, setPdfDragActive] = useState(false)
  const [coverDragActive, setCoverDragActive] = useState(false)
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  
  // Edit mode file upload state
  const [editPdfFile, setEditPdfFile] = useState<File | null>(null)
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null)
  const [editPdfUploading, setEditPdfUploading] = useState(false)
  const [editCoverUploading, setEditCoverUploading] = useState(false)
  const [editPdfDragActive, setEditPdfDragActive] = useState(false)
  const [editCoverDragActive, setEditCoverDragActive] = useState(false)
  const editPdfInputRef = useRef<HTMLInputElement>(null)
  const editCoverInputRef = useRef<HTMLInputElement>(null)
  
  // Authors management
  const [authors, setAuthors] = useState<number[]>([])
  const [lecturers, setLecturers] = useState<Lecturer[]>([])
  const [lecturersLoading, setLecturersLoading] = useState(false)
  const [authorSearch, setAuthorSearch] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const [userData, booksData] = await Promise.all([
        getCurrentUser(),
        getStaffBooks()
      ])
      setCurrentUser(userData)
      setBooks(booksData || [])
    } catch (e: any) {
      setError(e?.message || 'Không thể tải danh sách sách')
      setBooks(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Ensure newVersionData is initialized when Upload New Version modal opens (handles async state)
  useEffect(() => {
    if (uploadVersionModalOpen && selected && !newVersionData) {
      initializeNewVersionData(selected)
    }
  }, [uploadVersionModalOpen, selected?.id])

  const filtered = useMemo(() => {
    if (!books) return []
    return books
      .filter((b) => !b.is_archived || showArchived)
      .filter((b) => (statusFilter === 'ALL' ? true : b.approval_status === statusFilter))
      .filter((b) => {
        const q = query.trim().toLowerCase()
        if (!q) return true
        return (
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.tags && Array.isArray(b.tags) && b.tags.some((t) => t.toLowerCase().includes(q)))
        )
      })
  }, [books, query, statusFilter, showArchived])

  const [bookListPage, setBookListPage] = useState(1)
  useEffect(() => {
    setBookListPage(1)
  }, [query, statusFilter, showArchived])
  const paginatedFiltered = useMemo(
    () => filtered.slice((bookListPage - 1) * PAGINATION_PAGE_SIZE, bookListPage * PAGINATION_PAGE_SIZE),
    [filtered, bookListPage]
  )
  const totalBookPages = Math.ceil(filtered.length / PAGINATION_PAGE_SIZE)

  const loadLecturers = async () => {
    try {
      setLecturersLoading(true)
      const data = await getLecturers()
      setLecturers(data || [])
    } catch (e: any) {
      console.error('Failed to load lecturers:', e)
    } finally {
      setLecturersLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      title: '',
      tags: [],
      type: 'Main',
      price_vnd: 0,
      description: '',
      file_url: '',
      cover_image: '',
    })
    setFormError(null)
    setPdfFile(null)
    setCoverFile(null)
    setAuthors(currentUser ? [currentUser.id] : [])
    setAuthorSearch('')
  }

  const handleCreateBook = async (submitForApproval: boolean) => {
    try {
      setFormLoading(true)
      setFormError(null)

      // Validate
      if (!formData.title.trim()) {
        setFormError('Vui lòng nhập tiêu đề')
        return
      }
      if (authors.length === 0) {
        setFormError('Cần ít nhất một tác giả')
        return
      }

      const bookData: CreateBookRequest = {
        ...formData,
        author_ids: authors,
      }
      
      const newBook = await createBook(bookData)

      // If submitting for approval, do that
      if (submitForApproval) {
        await submitBookForApproval(newBook.id, 'Bản gửi đầu tiên')
      }

      // Reload books list
      await load()

      // Close modal and reset
      setOpen(false)
      resetForm()
    } catch (e: any) {
      setFormError(e?.message || 'Không thể tạo sách')
    } finally {
      setFormLoading(false)
    }
  }

  const handleUpdateBook = async (resubmitForApproval: boolean = false) => {
    if (!selected) return

    try {
      setFormLoading(true)
      setFormError(null)

      // Validate title if it was changed
      if (selected.title && !selected.title.trim()) {
        setFormError('Tiêu đề không được để trống')
        return
      }

      // Prepare update data - only include fields that can be updated
      const updateData: UpdateBookRequest = {}
      
      if (selected.title !== undefined) {
        updateData.title = selected.title
      }
      if (selected.tags !== undefined) {
        updateData.tags = selected.tags
      }
      if (selected.description !== undefined) {
        updateData.description = selected.description
      }
      
      // Upload new PDF if provided
      if (editPdfFile) {
        try {
          const pdfResult = await uploadBookPdf(editPdfFile)
          updateData.file_url = pdfResult.file_url
        } catch (e: any) {
          setFormError(e?.message || 'Không thể tải lên PDF')
          return
        }
      }
      
      // Upload new cover if provided
      if (editCoverFile) {
        try {
          const coverResult = await uploadBookCover(editCoverFile)
          updateData.cover_image = coverResult.cover_image
        } catch (e: any) {
          setFormError(e?.message || 'Không thể tải lên ảnh bìa')
          return
        }
      }

      // Update the book
      const updatedBook = await updateBook(selected.id, updateData)

      // If resubmitting for approval, do that
      if (resubmitForApproval) {
        await submitBookForApproval(updatedBook.id, 'Cập nhật theo phản hồi quản trị')
      }

      // Reload books list
      await load()

      // Close modal and reset
      setOpen(false)
      setSelected(null)
      setModalMode('VIEW')
      setEditPdfFile(null)
      setEditCoverFile(null)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể cập nhật sách')
    } finally {
      setFormLoading(false)
    }
  }

  const handleCancelSubmission = async (bookId: number) => {
    if (!confirm('Bạn có chắc muốn hủy gửi duyệt? Sách sẽ được chuyển về trạng thái nháp.')) {
      return
    }

    try {
      setFormLoading(true)
      setFormError(null)
      await cancelBookSubmission(bookId)
      await load()
      if (selected && selected.id === bookId) {
        setOpen(false)
        setSelected(null)
      }
    } catch (e: any) {
      setFormError(e?.message || 'Không thể hủy gửi duyệt')
    } finally {
      setFormLoading(false)
    }
  }

  const handleSubmitForApproval = async (bookId: number) => {
    try {
      setFormLoading(true)
      setFormError(null)
      await submitBookForApproval(bookId, 'Bản gửi đầu tiên')
      const updatedBooks = await getStaffBooks()
      setBooks(updatedBooks || [])
      const updated = updatedBooks?.find((b) => b.id === bookId)
      if (updated) setSelected(updated)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể gửi duyệt')
    } finally {
      setFormLoading(false)
    }
  }

  const handleCancelPublication = async (bookId: number) => {
    if (!confirm('Hủy xuất bản? Sách sẽ rút khỏi thư viện và chuyển về nháp.')) {
      return
    }

    try {
      setFormLoading(true)
      setFormError(null)
      await cancelBookPublication(bookId)
      await load()
      if (selected && selected.id === bookId) {
        setOpen(false)
        setSelected(null)
      }
    } catch (e: any) {
      setFormError(e?.message || 'Không thể hủy xuất bản')
    } finally {
      setFormLoading(false)
    }
  }

  const openAccessControlModal = () => {
    if (selected) {
      setAccessControlVisibility((selected.visibility === 'COURSE' ? 'GLOBAL' : (selected.visibility as 'PRIVATE' | 'GLOBAL')) || 'GLOBAL')
      setAccessControlModalOpen(true)
    }
  }

  const handleAccessControlSave = async () => {
    if (!selected) return
    try {
      setAccessControlSaving(true)
      setFormError(null)
      await updateBook(selected.id, { visibility: accessControlVisibility })
      await load()
      setSelected((prev) => prev ? { ...prev, visibility: accessControlVisibility } : null)
      setAccessControlModalOpen(false)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể cập nhật quyền truy cập')
    } finally {
      setAccessControlSaving(false)
    }
  }

  const handleArchive = async () => {
    if (!selected || selected.is_archived) return
    if (!confirm('Lưu trữ sách này? Sách sẽ ẩn khỏi danh sách mặc định và không thể bỏ lưu trữ.')) return
    try {
      setFormLoading(true)
      setFormError(null)
      await updateBook(selected.id, { is_archived: true })
      await load()
      setOpen(false)
      setSelected(null)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể lưu trữ')
    } finally {
      setFormLoading(false)
    }
  }

  const handleUpdateFormField = (field: keyof CreateBookRequest, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handlePdfUpload = async (file: File) => {
    if (file.type !== 'application/pdf') {
      setFormError('Chỉ chấp nhận tệp PDF')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setFormError('Dung lượng PDF phải nhỏ hơn 50MB')
      return
    }

    try {
      setPdfUploading(true)
      setFormError(null)
      const result = await uploadBookPdf(file)
      setPdfFile(file)
      handleUpdateFormField('file_url', result.file_url)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể tải lên PDF')
    } finally {
      setPdfUploading(false)
    }
  }

  const handleCoverUpload = async (file: File) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setFormError('Chỉ chấp nhận ảnh JPEG, PNG hoặc WEBP')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Dung lượng ảnh phải nhỏ hơn 5MB')
      return
    }

    try {
      setCoverUploading(true)
      setFormError(null)
      const result = await uploadBookCover(file)
      setCoverFile(file)
      handleUpdateFormField('cover_image', result.cover_image)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể tải lên ảnh bìa')
    } finally {
      setCoverUploading(false)
    }
  }

  const handlePdfDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setPdfDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) handlePdfUpload(file)
  }

  const handleCoverDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setCoverDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) handleCoverUpload(file)
  }

  const handleEditPdfUpload = async (file: File) => {
    if (file.type !== 'application/pdf') {
      setFormError('Chỉ chấp nhận tệp PDF')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setFormError('Dung lượng PDF phải nhỏ hơn 50MB')
      return
    }

    try {
      setEditPdfUploading(true)
      setFormError(null)
      const result = await uploadBookPdf(file)
      setEditPdfFile(file)
      // Store the URL in selected state for later use
      if (selected) {
        setSelected({ ...selected, file_url: result.file_url } as any)
      }
    } catch (e: any) {
      setFormError(e?.message || 'Không thể tải lên PDF')
    } finally {
      setEditPdfUploading(false)
    }
  }

  const handleEditCoverUpload = async (file: File) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      setFormError('Chỉ chấp nhận ảnh JPEG, PNG hoặc WEBP')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Dung lượng ảnh phải nhỏ hơn 5MB')
      return
    }

    try {
      setEditCoverUploading(true)
      setFormError(null)
      const result = await uploadBookCover(file)
      setEditCoverFile(file)
      // Store the URL in selected state for later use
      if (selected) {
        setSelected({ ...selected, cover_image: result.cover_image } as any)
      }
    } catch (e: any) {
      setFormError(e?.message || 'Không thể tải lên ảnh bìa')
    } finally {
      setEditCoverUploading(false)
    }
  }

  const handleEditPdfDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setEditPdfDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) handleEditPdfUpload(file)
  }

  const handleEditCoverDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setEditCoverDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) handleEditCoverUpload(file)
  }

  const handleNewVersionPdfUpload = async (file: File) => {
    if (file.type !== 'application/pdf') {
      setFormError('Chỉ chấp nhận tệp PDF')
      return
    }

    if (file.size > 50 * 1024 * 1024) {
      setFormError('Dung lượng PDF phải nhỏ hơn 50MB')
      return
    }

    try {
      setNewVersionPdfUploading(true)
      setFormError(null)
      setNewVersionPdfFile(file)
    } catch (e: any) {
      setFormError(e?.message || 'Không thể chuẩn bị PDF để tải lên')
      setNewVersionPdfFile(null)
    } finally {
      setNewVersionPdfUploading(false)
    }
  }

  const initializeNewVersionData = (book?: StaffBook | null) => {
    const target = book ?? selected
    if (target) {
      setNewVersionData({
        title: target.title || '',
        price_vnd: target.price_vnd || 0,
        description: target.description || '',
        tags: target.tags && Array.isArray(target.tags) ? target.tags : [],
      })
    }
  }

  const handleNewVersionPdfDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setNewVersionPdfDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) handleNewVersionPdfUpload(file)
  }

  const handleUploadNewVersion = async () => {
    if (!selected || !newVersionData) {
      setFormError('Vui lòng điền đủ các trường bắt buộc')
      return
    }

    // Check if at least one field has changed
    const hasChanges = 
      newVersionPdfFile !== null ||
      newVersionData.title !== selected.title ||
      newVersionData.price_vnd !== (selected.price_vnd || 0) ||
      newVersionData.description !== (selected.description || '') ||
      JSON.stringify(newVersionData.tags) !== JSON.stringify(selected.tags || [])

    if (!hasChanges) {
      setFormError('Chưa có thay đổi. Vui lòng chỉnh sửa ít nhất một nội dung trước khi gửi duyệt.')
      return
    }

    try {
      setFormLoading(true)
      setFormError(null)

      const updateData: UpdateBookRequest = {}
      const changeLogItems: string[] = []

      // Upload new PDF if provided
      if (newVersionPdfFile) {
        const pdfResult = await uploadBookPdf(newVersionPdfFile)
        updateData.file_url = pdfResult.file_url
        changeLogItems.push(`- Updated PDF file: ${newVersionPdfFile.name} (${formatFileSize(newVersionPdfFile.size)})`)
      }

      // Update other fields if changed
      if (newVersionData.title !== selected.title) {
        updateData.title = newVersionData.title
        changeLogItems.push(`- Title changed: "${selected.title}" → "${newVersionData.title}"`)
      }
      if (newVersionData.price_vnd !== (selected.price_vnd || 0)) {
        updateData.price_vnd = newVersionData.price_vnd
        changeLogItems.push(`- Price changed: ${formatPrice(selected.price_vnd || 0)} → ${formatPrice(newVersionData.price_vnd)}`)
      }
      if (newVersionData.description !== (selected.description || '')) {
        updateData.description = newVersionData.description
        changeLogItems.push(`- Description updated`)
      }
      if (JSON.stringify(newVersionData.tags) !== JSON.stringify(selected.tags || [])) {
        updateData.tags = newVersionData.tags
        const oldTags = (selected.tags || []).join(', ') || '(none)'
        const newTags = newVersionData.tags.join(', ') || '(none)'
        changeLogItems.push(`- Tags changed: [${oldTags}] → [${newTags}]`)
      }

      // Build change log
      const changeLog = `New version submission:\n${changeLogItems.join('\n')}`

      // Update the book with all changes (this saves the changes but doesn't publish them)
      await updateBook(selected.id, updateData)

      // Submit for admin approval
      await submitBookForApproval(selected.id, changeLog)

      // Reload books list and update selected book
      const updatedBooks = await getStaffBooks()
      setBooks(updatedBooks || [])
      
      // Update selected book if modal is still open
      if (selected) {
        const updatedBook = updatedBooks?.find(b => b.id === selected.id)
        if (updatedBook) {
          setSelected(updatedBook)
        }
      }

      // Close modal and reset
      setUploadVersionModalOpen(false)
      setNewVersionPdfFile(null)
      setNewVersionData(null)
      setShowComparison(false)
      
      // Show success message
      alert('Đã gửi phiên bản mới để quản trị duyệt. Thay đổi sẽ được xem xét trước khi áp dụng.')
    } catch (e: any) {
      setFormError(e?.message || 'Không thể gửi phiên bản mới để duyệt')
    } finally {
      setFormLoading(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  const formatPrice = (value: number | string): string => {
    const numValue = typeof value === 'string' ? parseFloat(value.replace(/[^\d]/g, '')) : value
    if (isNaN(numValue) || numValue === 0) return '0đ'
    return numValue.toLocaleString('vi-VN') + 'đ'
  }

  const handlePriceChange = (value: string) => {
    // Remove all non-digit characters
    const numericValue = value.replace(/[^\d]/g, '')
    const parsedValue = numericValue ? parseInt(numericValue, 10) : 0
    handleUpdateFormField('price_vnd', parsedValue)
  }

  const addAuthor = (lecturerId: number) => {
    if (!authors.includes(lecturerId)) {
      setAuthors([...authors, lecturerId])
      setAuthorSearch('')
    }
  }

  const removeAuthor = (lecturerId: number) => {
    setAuthors(authors.filter((id) => id !== lecturerId))
  }

  const filteredLecturers = useMemo(() => {
    if (!authorSearch.trim()) return lecturers.filter((l) => !authors.includes(l.id))
    const q = authorSearch.toLowerCase()
    return lecturers.filter(
      (l) => !authors.includes(l.id) && (l.name.toLowerCase().includes(q) || l.lecturer_code.toLowerCase().includes(q))
    )
  }, [lecturers, authors, authorSearch])

  const openBookModal = (b: StaffBook) => {
    setSelected(b)
    setModalMode('VIEW')
    setOpen(true)
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Sách của tôi"
        subtitle="Bạn là tác giả các sách này. Chỉnh sửa, gửi duyệt và quản lý xuất bản."
        right={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tiêu đề, tác giả, nhãn..."
                className="w-full sm:w-72 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
              >
                <option value="ALL">Tất cả</option>
                <option value="DRAFT">Nháp</option>
                <option value="PENDING">Chờ duyệt</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="REJECTED">Từ chối</option>
                <option value="UPDATE_REQUIRED">Cần cập nhật</option>
              </select>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 dark:bg-slate-700"
                />
                Hiện đã lưu trữ
              </label>
            </div>
            <div className="flex gap-2">
              <SecondaryButton onClick={load}>Làm mới</SecondaryButton>
              <PrimaryButton
                onClick={async () => {
                  setModalMode('CREATE')
                  setSelected(null)
                  resetForm()
                  await loadLecturers()
                  setOpen(true)
                }}
              >
                Thêm sách
              </PrimaryButton>
            </div>
          </div>
        }
      />

      {error && <ErrorBanner message={error.includes('books') ? error : 'Không thể tải danh sách sách'} />}

      {/* Layout Controls */}
      {!loading && books && books.length > 0 && (
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">Hiển thị:</span>
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
              {(['grid', 'list', 'detail'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setLayoutMode(mode)}
                  className={`px-3 py-2 rounded-lg text-xs font-extrabold transition-all ${
                    layoutMode === mode
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {mode === 'grid' ? 'Lưới' : mode === 'list' ? 'Danh sách' : 'Chi tiết'}
                </button>
              ))}
            </div>
          </div>
          <span className="text-sm font-semibold text-slate-600 dark:text-slate-400">{filtered.length} sách</span>
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</div>
      ) : books === null ? (
        <ErrorBanner message="Không thể tải danh sách sách" />
      ) : filtered.length === 0 ? (
        <Card>
          <CardBody>
            <p className="text-center py-8 text-slate-700 dark:text-slate-300 font-semibold">
              {query || statusFilter !== 'ALL' ? 'Không có sách khớp bộ lọc' : 'Chưa có sách. Thêm sách đầu tiên để bắt đầu.'}
            </p>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* Grid Layout */}
          {layoutMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {paginatedFiltered.map((b) => (
                <div
                  key={b.id}
                  className="group flex flex-col bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-lg transition-all overflow-hidden"
                >
                  <div
                    onClick={() => openBookModal(b)}
                    className="cursor-pointer flex-1 min-h-0 flex flex-col"
                  >
                    <div className="aspect-[3/4] relative bg-slate-100 dark:bg-slate-700">
                      {b.cover_image ? (
                        <Image
                          src={coverUrl(b.cover_image)}
                          alt={b.title}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                          <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                          </svg>
                        </div>
                      )}
                      <div className="absolute top-2 right-2 flex gap-1.5 rounded-full bg-white/85 dark:bg-slate-900/85 backdrop-blur-md px-2.5 py-1 shadow-md">
                        <Pill tone={statusTone(b.approval_status) as any}>{b.approval_status}</Pill>
                        {b.is_archived && <Pill tone="slate">Đã lưu trữ</Pill>}
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-extrabold text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {b.title}
                      </h3>
                      <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-400 line-clamp-1">
                        {b.author}
                      </p>
                      {b.tags && b.tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {b.tags.slice(0, 2).map((t) => (
                            <span key={t} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-xs font-semibold">
                              {t}
                            </span>
                          ))}
                          {b.tags.length > 2 && (
                            <span className="px-2 py-0.5 text-slate-500 dark:text-slate-400 text-xs font-semibold">+{b.tags.length - 2}</span>
                          )}
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-between text-xs font-semibold">
                        <span className="text-blue-600 dark:text-blue-400">Sách của bạn • {b.version}</span>
                        <span className="text-slate-500 dark:text-slate-400">{new Date(b.last_updated).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex-shrink-0 px-4 py-4 flex gap-2 border-t border-slate-100 dark:border-slate-700" onClick={(e) => e.stopPropagation()}>
                    <Link
                      href={b.file_url ? `/staff/books/${b.id}/preview` : '#'}
                      onClick={(e) => !b.file_url && e.preventDefault()}
                      className={`flex-1 text-center px-3 py-2 rounded-xl border text-xs font-extrabold transition-colors ${
                        b.file_url
                          ? 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-600'
                          : 'bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                      }`}
                      title={b.file_url ? 'Xem trước PDF' : 'Chưa có PDF'}
                    >
                      Xem trước
                    </Link>
                    {b.approval_status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActionModalBook(b)
                          setActionModalOpen(true)
                        }}
                        className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-extrabold hover:bg-amber-100 dark:hover:bg-amber-900/50"
                      >
                        Hủy gửi
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* List Layout */}
          {layoutMode === 'list' && (
            <Card>
              <CardBody>
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {paginatedFiltered.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center gap-4 py-4 hover:bg-slate-50/60 dark:hover:bg-slate-700/50 cursor-pointer transition-colors rounded-xl px-3 -mx-3"
                      onClick={() => openBookModal(b)}
                    >
                      <div className="w-16 h-20 relative flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden">
                        {b.cover_image ? (
                          <Image src={coverUrl(b.cover_image)} alt={b.title} fill className="object-cover" unoptimized />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                            <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-extrabold text-slate-900 dark:text-slate-100 truncate">{b.title}</h3>
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-400 truncate">{b.author}</p>
                        {b.tags && b.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {b.tags.slice(0, 3).map((t) => (
                              <Pill key={t}>{t}</Pill>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        <Pill tone={statusTone(b.approval_status) as any}>{b.approval_status}</Pill>
                        <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">Sách của bạn</span>
                        <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">{b.version}</span>
                        <Link
                          href={b.file_url ? `/staff/books/${b.id}/preview` : '#'}
                          onClick={(e) => {
                            if (!b.file_url) e.preventDefault()
                            else e.stopPropagation()
                          }}
                          className={`px-3 py-2 rounded-xl border text-xs font-extrabold ${
                            b.file_url ? 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          Xem trước
                        </Link>
                        {b.approval_status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setActionModalBook(b)
                              setActionModalOpen(true)
                            }}
                            className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-extrabold"
                          >
                            Hủy gửi
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}

          {/* Detail Layout */}
          {layoutMode === 'detail' && (
            <div className="space-y-4">
              {paginatedFiltered.map((b) => (
                <Card key={b.id}>
                  <CardBody>
                    <div className="flex flex-col gap-0">
                    <div
                      onClick={() => openBookModal(b)}
                      className="flex gap-6 cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-700/30 transition-colors rounded-xl p-4 -m-4"
                    >
                      <div className="w-32 h-44 relative flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-xl overflow-hidden">
                        {b.cover_image ? (
                          <Image src={coverUrl(b.cover_image)} alt={b.title} fill className="object-cover" unoptimized />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
                            <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M9 4.804A7.968 7.968 0 005.5 4c-1.255 0-2.443.29-3.5.804v10A7.969 7.969 0 015.5 14c1.669 0 3.218.51 4.5 1.385A7.962 7.962 0 0114.5 14c1.255 0 2.443.29 3.5.804v-10A7.968 7.968 0 0014.5 4c-1.255 0-2.443.29-3.5.804V12a1 1 0 11-2 0V4.804z" />
                            </svg>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">{b.title}</h3>
                            <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-400">Tác giả: {b.author}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Pill tone={statusTone(b.approval_status) as any}>{b.approval_status}</Pill>
                            {b.is_archived && <Pill tone="slate">Đã lưu trữ</Pill>}
                          </div>
                        </div>
                        {b.description && (
                          <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 line-clamp-2">{b.description}</p>
                        )}
                        {b.tags && b.tags.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {b.tags.map((t) => (
                              <Pill key={t}>{t}</Pill>
                            ))}
                          </div>
                        )}
                        <div className="mt-4 flex items-center gap-4 text-sm font-semibold text-slate-500 dark:text-slate-400">
                          <span className="text-blue-600 dark:text-blue-400">Sách của bạn • Có thể chỉnh sửa và quản lý</span>
                          <span>{b.version}</span>
                          <span>{b.courses_used_in?.length ?? 0} khóa</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex-shrink-0 flex items-center gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-slate-700" onClick={(e) => e.stopPropagation()}>
                      <Link
                        href={b.file_url ? `/staff/books/${b.id}/preview` : '#'}
                        onClick={(e) => {
                          if (!b.file_url) e.preventDefault()
                          else e.stopPropagation()
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-extrabold ${
                          b.file_url ? 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600' : 'bg-slate-100 dark:bg-slate-700 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Xem trước
                      </Link>
                      {b.approval_status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setActionModalBook(b)
                            setActionModalOpen(true)
                          }}
                          className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-extrabold"
                        >
                          Hủy gửi duyệt
                        </button>
                      )}
                    </div>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}

          {filtered.length > PAGINATION_PAGE_SIZE && (
            <nav className="flex flex-wrap items-center justify-center gap-2 py-6" aria-label="Phân trang">
              <button
                type="button"
                onClick={() => setBookListPage((p) => Math.max(1, p - 1))}
                disabled={bookListPage <= 1}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                « Prev
              </button>
              {Array.from({ length: totalBookPages }, (_, i) => i + 1).length <= 7
                ? Array.from({ length: totalBookPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setBookListPage(p)}
                      className={`min-w-[2.5rem] px-3 py-2 rounded-xl font-semibold text-sm transition-colors ${
                        bookListPage === p
                          ? 'bg-blue-600 text-white border border-blue-600'
                          : 'border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {p}
                    </button>
                  ))
                : (() => {
                    const pages: (number | 'ellipsis')[] = [1]
                    if (bookListPage > 3) pages.push('ellipsis')
                    for (let i = Math.max(2, bookListPage - 1); i <= Math.min(totalBookPages - 1, bookListPage + 1); i++) {
                      if (!pages.includes(i)) pages.push(i)
                    }
                    if (bookListPage < totalBookPages - 2) pages.push('ellipsis')
                    if (totalBookPages > 1) pages.push(totalBookPages)
                    return pages.map((p, i) =>
                      p === 'ellipsis' ? (
                        <span key={`e-${i}`} className="px-2 text-slate-400 dark:text-slate-500">...</span>
                      ) : (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setBookListPage(p)}
                          className={`min-w-[2.5rem] px-3 py-2 rounded-xl font-semibold text-sm transition-colors ${
                            bookListPage === p
                              ? 'bg-blue-600 text-white border border-blue-600'
                              : 'border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )
                  })()}
              <button
                type="button"
                onClick={() => setBookListPage((p) => Math.min(totalBookPages, p + 1))}
                disabled={bookListPage >= totalBookPages}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Next »
              </button>
            </nav>
          )}
        </>
      )}

      <Modal
        open={open}
        title={modalMode === 'CREATE' ? 'Thêm sách' : modalMode === 'EDIT' ? 'Chỉnh sửa sách' : selected ? selected.title : 'Chi tiết sách'}
        // subtitle={
        //   modalMode === 'CREATE' 
        //     ? 'Input-version: fill metadata then save draft or submit for approval.' 
        //     : modalMode === 'EDIT'
        //     ? 'Update your book according to admin feedback, then resubmit for approval.'
        //     : 'Fine-grained control over a single book.'
        // }
        onClose={() => {
          setOpen(false)
          // Clear selected when closing to prevent stale data
          if (modalMode === 'VIEW' || modalMode === 'EDIT') {
            setSelected(null)
            setEditPdfFile(null)
            setEditCoverFile(null)
          }
        }}
        width="max-w-4xl"
        footer={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {modalMode === 'VIEW' && selected && !selected.is_archived && selected.approval_status !== 'PENDING' && (
                <SecondaryButton onClick={openAccessControlModal}>Quyền truy cập</SecondaryButton>
              )}
              {modalMode === 'VIEW' && selected && !selected.is_archived && (selected.approval_status === 'APPROVED' || selected.approval_status === 'REJECTED' || selected.approval_status === 'UPDATE_REQUIRED') && (
                <SecondaryButton onClick={() => {
                  setNewVersionPdfFile(null)
                  setFormError(null)
                  setShowComparison(false)
                  initializeNewVersionData()
                  setUploadVersionModalOpen(true)
                }}>Tải lên phiên bản mới</SecondaryButton>
              )}
              {modalMode === 'VIEW' && selected && !selected.is_archived && selected.approval_status === 'APPROVED' && (
                <SecondaryButton
                  onClick={() => void handleCancelPublication(selected.id)}
                  disabled={formLoading}
                  className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 border-red-200 dark:border-red-800"
                >
                  {formLoading ? 'Đang hủy...' : 'Hủy xuất bản'}
                </SecondaryButton>
              )}
              {modalMode === 'VIEW' && selected && selected.approval_status !== 'PENDING' && !selected.is_archived && (
                <SecondaryButton onClick={() => void handleArchive()}>
                  Lưu trữ
                </SecondaryButton>
              )}
              {modalMode === 'VIEW' && selected && !selected.is_archived && selected.approval_status === 'PENDING' && (
                <SecondaryButton 
                  onClick={() => {
                    setActionModalBook(selected)
                    setActionModalOpen(true)
                  }}
                >
                  Hủy gửi duyệt
                </SecondaryButton>
              )}
              {modalMode === 'VIEW' && selected && !selected.is_archived && selected.approval_status === 'DRAFT' && (
                <>
                  <SecondaryButton onClick={async () => {
                    setModalMode('EDIT')
                    await loadLecturers()
                  }}>Chỉnh sửa</SecondaryButton>
                  <PrimaryButton
                    onClick={() => void handleSubmitForApproval(selected.id)}
                    disabled={formLoading}
                  >
                    {formLoading ? 'Đang gửi...' : 'Gửi duyệt'}
                  </PrimaryButton>
                </>
              )}
              {modalMode === 'VIEW' && selected && !selected.is_archived && (selected.approval_status === 'REJECTED' || selected.approval_status === 'UPDATE_REQUIRED') && selected.rejection_reason && (
                <SecondaryButton onClick={() => {
                  setActionModalBook(selected)
                  setActionModalOpen(true)
                }}>Xem phản hồi</SecondaryButton>
              )}
              {modalMode === 'VIEW' && selected && selected.is_archived && (
                <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">Đã lưu trữ — chỉ xem</span>
              )}
            </div>
            <div className="flex gap-2">
              {modalMode === 'CREATE' ? (
                <>
                  <SecondaryButton onClick={() => {
                    setOpen(false)
                    resetForm()
                  }}>Hủy</SecondaryButton>
                  <SecondaryButton 
                    onClick={() => void handleCreateBook(false)}
                    disabled={formLoading}
                  >
                    {formLoading ? 'Đang lưu...' : 'Lưu nháp'}
                  </SecondaryButton>
                  <PrimaryButton 
                    onClick={() => void handleCreateBook(true)}
                    disabled={formLoading}
                  >
                    {formLoading ? 'Đang gửi...' : 'Gửi xuất bản'}
                  </PrimaryButton>
                </>
              ) : modalMode === 'EDIT' ? (
                <>
                  <SecondaryButton onClick={() => {
                    setOpen(false)
                    setSelected(null)
                    setEditPdfFile(null)
                    setEditCoverFile(null)
                  }}>Hủy</SecondaryButton>
                  <SecondaryButton 
                    onClick={() => void handleUpdateBook(false)}
                    disabled={formLoading}
                  >
                    {formLoading ? 'Đang lưu...' : 'Lưu nháp'}
                  </SecondaryButton>
                  <PrimaryButton 
                    onClick={() => void handleUpdateBook(true)}
                    disabled={formLoading}
                  >
                    {formLoading ? 'Đang gửi...' : 'Gửi duyệt'}
                  </PrimaryButton>
                </>
              ) : (
                <PrimaryButton onClick={() => {
                  setOpen(false)
                  setSelected(null)
                  setEditPdfFile(null)
                  setEditCoverFile(null)
                }}>Đóng</PrimaryButton>
              )}
            </div>
          </div>
        }
      >
        {modalMode === 'VIEW' && !selected ? (
          <ErrorBanner message="Không tải được dữ liệu sách" />
        ) : (
          <div className="space-y-8">
            {formError && <ErrorBanner message={formError} />}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Thông tin sách</p>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Tiêu đề</label>
                    <input
                      value={modalMode === 'CREATE' ? formData.title : selected?.title || ''}
                      onChange={(e) => {
                        if (modalMode === 'CREATE') {
                          handleUpdateFormField('title', e.target.value)
                        } else if (modalMode === 'EDIT' && selected) {
                          setSelected({ ...selected, title: e.target.value })
                        }
                      }}
                      placeholder="Nhập tiêu đề"
                      disabled={modalMode === 'VIEW'}
                      className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Tác giả</label>
                    {modalMode === 'CREATE' ? (
                      <div className="space-y-3">
                        {/* List of selected authors */}
                        {authors.length > 0 && (
                          <div className="space-y-2">
                            {authors.map((authorId) => {
                              const lecturer = lecturers.find((l) => l.id === authorId)
                              return (
                                <div
                                  key={authorId}
                                  className="flex items-center justify-between bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5"
                                >
                                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {lecturer ? `${lecturer.name} (${lecturer.lecturer_code})` : `ID: ${authorId}`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => removeAuthor(authorId)}
                                    disabled={authors.length === 1}
                                    className="text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed"
                                    title={authors.length === 1 ? 'Cần ít nhất một tác giả' : 'Xóa tác giả'}
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                  </button>
                                </div>
                              )
                            })}
                          </div>
                        )}
                        
                        {/* Add author dropdown */}
                        <div className="relative">
                          <input
                            type="text"
                            value={authorSearch}
                            onChange={(e) => setAuthorSearch(e.target.value)}
                            placeholder="Tìm và chọn tác giả..."
                            className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                          />
                          {authorSearch && filteredLecturers.length > 0 && (
                            <div className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                              {filteredLecturers.map((lecturer) => (
                                <button
                                  key={lecturer.id}
                                  type="button"
                                  onClick={() => addAuthor(lecturer.id)}
                                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-600 last:border-b-0"
                                >
                                  <div className="font-extrabold">{lecturer.name}</div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">{lecturer.lecturer_code}</div>
                                </button>
                              ))}
                            </div>
                          )}
                          {authorSearch && filteredLecturers.length === 0 && (
                            <div className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-lg px-4 py-2.5 text-sm text-slate-500 dark:text-slate-400">
                              Không tìm thấy giảng viên
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-semibold">
                          {authors.length === 0 ? 'Chọn ít nhất một tác giả từ danh sách phía trên.' : `Đã chọn ${authors.length} tác giả.`}
                        </p>
                      </div>
                    ) : (
                      <input
                        value={selected?.author || ''}
                        disabled
                        className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 opacity-60"
                      />
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Loại</label>
                      <select 
                        value={modalMode === 'CREATE' ? formData.type : 'Main'}
                        onChange={(e) => modalMode === 'CREATE' && handleUpdateFormField('type', e.target.value)}
                        disabled={modalMode === 'VIEW'}
                        className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 disabled:opacity-60 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                      >
                        <option value="Main">Chính</option>
                        <option value="Supplementary">Bổ sung</option>
                        <option value="Reference">Tham khảo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Giá (VNĐ)</label>
                      {modalMode === 'CREATE' ? (
                        <input
                          value={formatPrice(formData.price_vnd)}
                          onChange={(e) => handlePriceChange(e.target.value)}
                          placeholder="0đ"
                          className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                        />
                      ) : (
                        <input
                          value={formatPrice(selected?.price_vnd ?? 0)}
                          disabled
                          className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 opacity-60"
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Nhãn</label>
                    <TagSelector
                      selectedTags={modalMode === 'CREATE' ? formData.tags : (selected?.tags && Array.isArray(selected.tags) ? selected.tags : [])}
                      onChange={(tags) => {
                        if (modalMode === 'CREATE') {
                          handleUpdateFormField('tags', tags)
                        } else if (modalMode === 'EDIT' && selected) {
                          setSelected({ ...selected, tags })
                        }
                      }}
                      disabled={modalMode === 'VIEW'}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Mô tả</label>
                    <textarea
                      value={modalMode === 'CREATE' ? formData.description || '' : selected?.description || ''}
                      onChange={(e) => {
                        if (modalMode === 'CREATE') {
                          handleUpdateFormField('description', e.target.value)
                        } else if (modalMode === 'EDIT' && selected) {
                          setSelected({ ...selected, description: e.target.value })
                        }
                      }}
                      placeholder="Nhập mô tả sách"
                      disabled={modalMode === 'VIEW'}
                      rows={4}
                      className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 disabled:opacity-60 resize-none focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Lịch sử phiên bản</p>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 overflow-hidden">
                  <div className="p-4 border-b border-slate-100 dark:border-slate-600 flex items-center justify-between">
                    <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Hiện tại</p>
                    <Pill tone={statusTone(selected?.approval_status || 'DRAFT') as any}>{selected?.approval_status || 'DRAFT'}</Pill>
                  </div>
                  <div className="p-4 space-y-4 text-sm font-semibold text-slate-700 dark:text-slate-300">
                    {selected?.version_history && selected.version_history.length > 0 ? (
                      [...selected.version_history].sort((a, b) => {
                        const aDate = a.submitted_at ? new Date(a.submitted_at).getTime() : 0
                        const bDate = b.submitted_at ? new Date(b.submitted_at).getTime() : 0
                        return bDate - aDate
                      }).map((vh, idx) => {
                        let statusText = ''
                        let statusToneColor = 'slate'
                        if (vh.status === 'PENDING') {
                          statusText = 'Chờ duyệt'
                          statusToneColor = 'amber'
                        } else if (vh.status === 'APPROVED') {
                          statusText = 'Đã duyệt'
                          statusToneColor = 'emerald'
                        } else if (vh.status === 'FAILED_APPROVAL') {
                          statusText = 'Từ chối'
                          statusToneColor = 'red'
                        } else if (vh.status === 'CANCELLED') {
                          statusText = 'Đã hủy'
                          statusToneColor = 'slate'
                        } else if (vh.status === 'REJECTED') {
                          statusText = 'Từ chối'
                          statusToneColor = 'red'
                        }
                        const isCurrent = String(vh.version_number || '').toLowerCase() === String(selected?.version || '').toLowerCase()
                        return (
                          <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-800/50 p-3 space-y-2">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-bold">{vh.version_number}</span>
                                <Pill tone={statusToneColor as any}>{statusText}</Pill>
                                {isCurrent && <span className="text-xs text-blue-600 dark:text-blue-400 font-extrabold">(hiện tại)</span>}
                              </div>
                              <span className="text-slate-500 dark:text-slate-400 text-xs">
                                Gửi: {vh.submitted_at ? new Date(vh.submitted_at).toLocaleString('vi-VN') : '—'}
                                {vh.reviewed_at && ` · Duyệt: ${new Date(vh.reviewed_at).toLocaleString('vi-VN')}`}
                              </span>
                            </div>
                            {vh.change_log && (
                              <p className="text-xs text-slate-600 dark:text-slate-400 font-normal whitespace-pre-wrap">{vh.change_log}</p>
                            )}
                            {(vh.status === 'FAILED_APPROVAL' || vh.status === 'REJECTED') && vh.rejection_reason && (
                              <p className="text-xs text-red-600 dark:text-red-400 font-normal whitespace-pre-wrap border-l-2 border-red-300 dark:border-red-700 pl-2">Lý do: {vh.rejection_reason}</p>
                            )}
                          </div>
                        )
                      })
                    ) : (
                      <div className="flex items-center justify-between py-1">
                        <span className="text-slate-500 dark:text-slate-400">Chưa có lịch sử phiên bản</span>
                        <span className="text-xs text-slate-400 dark:text-slate-500">Gửi duyệt để tạo bản ghi</span>
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Thống kê sử dụng</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">Lượt tải</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-slate-100">{selected?.download_count ?? 0}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 dark:text-slate-400">Phân loại khóa</p>
                    <p className="mt-1 text-xl font-extrabold text-slate-900 dark:text-slate-100">{selected?.courses_used_in?.length ?? 0}</p>
                  </div>
                </div>

                {selected?.new_version_available && (
                  <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4">
                    <p className="text-sm font-extrabold text-amber-900 dark:text-amber-200">New version available ({selected.new_version_available})</p>
                    <p className="mt-1 text-sm font-semibold text-amber-900/90 dark:text-amber-200/90">
                      You can update to the new version when ready.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {modalMode === 'CREATE' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* PDF Upload */}
                <div className="space-y-3">
                  <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100">Tệp PDF</label>
                  <div
                    onDragEnter={(e) => {
                      e.preventDefault()
                      setPdfDragActive(true)
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault()
                      setPdfDragActive(false)
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handlePdfDrop}
                    className={`relative rounded-2xl border-2 border-dashed p-6 transition-colors ${
                      pdfDragActive
                        ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/30'
                        : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-500'
                    }`}
                  >
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept="application/pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handlePdfUpload(file)
                      }}
                      className="hidden"
                    />
                    
                    {pdfUploading ? (
                      <div className="text-center py-4">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-solid border-blue-500 border-r-transparent"></div>
                        <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Đang tải PDF lên...</p>
                      </div>
                    ) : pdfFile ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center">
                          <svg className="h-12 w-12 text-red-500 dark:text-red-400" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M4 18h12V6h-4V2H4v16zm-2 1V0h12l4 4v16H2v-1z" />
                          </svg>
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{pdfFile.name}</p>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{formatFileSize(pdfFile.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPdfFile(null)
                            handleUpdateFormField('file_url', '')
                          }}
                          className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Xóa và chọn tệp khác
                        </button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <svg
                          className="mx-auto h-12 w-12 text-slate-400 dark:text-slate-500"
                          stroke="currentColor"
                          fill="none"
                          viewBox="0 0 48 48"
                        >
                          <path
                            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <p className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">Thả tệp PDF vào đây</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">hoặc nhấn để chọn tệp</p>
                        <button
                          type="button"
                          onClick={() => pdfInputRef.current?.click()}
                          className="mt-4 px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Chọn tệp PDF
                        </button>
                        <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 font-semibold">Tối đa: 50MB</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cover Image Upload */}
                <div className="space-y-3">
                  <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100">Ảnh bìa (không bắt buộc)</label>
                  <div
                    onDragEnter={(e) => {
                      e.preventDefault()
                      setCoverDragActive(true)
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault()
                      setCoverDragActive(false)
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleCoverDrop}
                    className={`relative rounded-2xl border-2 border-dashed p-6 transition-colors ${
                      coverDragActive
                        ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/30'
                        : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-500'
                    }`}
                  >
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/jpg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleCoverUpload(file)
                      }}
                      className="hidden"
                    />
                    
                    {coverUploading ? (
                      <div className="text-center py-4">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-solid border-blue-500 border-r-transparent"></div>
                        <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Đang tải ảnh lên...</p>
                      </div>
                    ) : coverFile ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center">
                          <img
                            src={URL.createObjectURL(coverFile)}
                            alt="Cover preview"
                            loading="lazy"
                            className="h-32 w-auto rounded-xl object-cover"
                          />
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{coverFile.name}</p>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{formatFileSize(coverFile.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCoverFile(null)
                            handleUpdateFormField('cover_image', '')
                          }}
                          className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Xóa và chọn ảnh khác
                        </button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <svg
                          className="mx-auto h-12 w-12 text-slate-400 dark:text-slate-500"
                          stroke="currentColor"
                          fill="none"
                          viewBox="0 0 48 48"
                        >
                          <path
                            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <p className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">Thả ảnh vào đây</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">hoặc nhấn để chọn tệp</p>
                        <button
                          type="button"
                          onClick={() => coverInputRef.current?.click()}
                          className="mt-4 px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Select Image
                        </button>
                        <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 font-semibold">JPEG, PNG, WEBP • Tối đa 5MB</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {modalMode === 'EDIT' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* PDF Upload for Edit */}
                <div className="space-y-3">
                  <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100">Tệp PDF</label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mb-2">
                    {selected?.file_url ? 'Đã có tệp. Tải PDF mới để thay thế.' : 'Tải tệp PDF mới để thay thế bản hiện tại'}
                  </p>
                  <div
                    onDragEnter={(e) => {
                      e.preventDefault()
                      setEditPdfDragActive(true)
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault()
                      setEditPdfDragActive(false)
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleEditPdfDrop}
                    className={`relative rounded-2xl border-2 border-dashed p-6 transition-colors ${
                      editPdfDragActive
                        ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/30'
                        : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-500'
                    }`}
                  >
                    <input
                      ref={editPdfInputRef}
                      type="file"
                      accept="application/pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleEditPdfUpload(file)
                      }}
                      className="hidden"
                    />
                    
                    {editPdfUploading ? (
                      <div className="text-center py-4">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-solid border-blue-500 border-r-transparent"></div>
                        <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Đang tải PDF lên...</p>
                      </div>
                    ) : editPdfFile ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center">
                          <svg className="h-12 w-12 text-red-500 dark:text-red-400" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M4 18h12V6h-4V2H4v16zm-2 1V0h12l4 4v16H2v-1z" />
                          </svg>
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{editPdfFile.name}</p>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{formatFileSize(editPdfFile.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditPdfFile(null)
                            if (selected) {
                              setSelected({ ...selected, file_url: undefined } as any)
                            }
                          }}
                          className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Xóa và chọn tệp khác
                        </button>
                      </div>
                    ) : selected?.file_url ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center">
                          <svg className="h-12 w-12 text-emerald-500 dark:text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M4 18h12V6h-4V2H4v16zm-2 1V0h12l4 4v16H2v-1z" />
                          </svg>
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">PDF hiện tại</p>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate" title={selected.file_url}>
                            {(selected.file_url as string).split('/').pop() || 'PDF file'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => editPdfInputRef.current?.click()}
                          className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Thay PDF
                        </button>
                        <p className="text-center text-xs text-slate-400 dark:text-slate-500 font-semibold">hoặc thả tệp mới vào đây</p>
                      </div>
                    ) : (
                      <div className="text-center">
                        <svg
                          className="mx-auto h-12 w-12 text-slate-400 dark:text-slate-500"
                          stroke="currentColor"
                          fill="none"
                          viewBox="0 0 48 48"
                        >
                          <path
                            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <p className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">Thả tệp PDF vào đây</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">hoặc nhấn để chọn tệp</p>
                        <button
                          type="button"
                          onClick={() => editPdfInputRef.current?.click()}
                          className="mt-4 px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Chọn tệp PDF
                        </button>
                        <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 font-semibold">Tối đa: 50MB</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cover Image Upload for Edit */}
                <div className="space-y-3">
                  <label className="block text-sm font-extrabold text-slate-900 dark:text-slate-100">Ảnh bìa (không bắt buộc)</label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mb-2">
                    {selected?.cover_image ? 'Current cover saved. Upload a new image to replace it.' : 'Upload a new cover image to replace the current one'}
                  </p>
                  <div
                    onDragEnter={(e) => {
                      e.preventDefault()
                      setEditCoverDragActive(true)
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault()
                      setEditCoverDragActive(false)
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleEditCoverDrop}
                    className={`relative rounded-2xl border-2 border-dashed p-6 transition-colors ${
                      editCoverDragActive
                        ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/30'
                        : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-500'
                    }`}
                  >
                    <input
                      ref={editCoverInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/jpg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleEditCoverUpload(file)
                      }}
                      className="hidden"
                    />
                    
                    {editCoverUploading ? (
                      <div className="text-center py-4">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-solid border-blue-500 border-r-transparent"></div>
                        <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Đang tải ảnh lên...</p>
                      </div>
                    ) : editCoverFile ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center">
                          <img
                            src={URL.createObjectURL(editCoverFile)}
                            alt="Cover preview"
                            loading="lazy"
                            className="h-32 w-auto rounded-xl object-cover"
                          />
                        </div>
                        <div className="text-center">
                          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{editCoverFile.name}</p>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{formatFileSize(editCoverFile.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditCoverFile(null)
                            if (selected) {
                              setSelected({ ...selected, cover_image: undefined } as any)
                            }
                          }}
                          className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Xóa và chọn ảnh khác
                        </button>
                      </div>
                    ) : selected?.cover_image ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-center min-h-[8rem]">
                          <img
                            src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${String(selected.cover_image).startsWith('/') ? '' : '/'}${selected.cover_image}`}
                            alt="Current cover"
                            loading="lazy"
                            className="h-32 w-auto rounded-xl object-cover max-w-full"
                          />
                        </div>
                        <p className="text-center text-xs font-extrabold text-slate-900 dark:text-slate-100">Bìa hiện tại</p>
                        <button
                          type="button"
                          onClick={() => editCoverInputRef.current?.click()}
                          className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Replace cover
                        </button>
                        <p className="text-center text-xs text-slate-400 dark:text-slate-500 font-semibold">hoặc thả ảnh mới vào đây</p>
                      </div>
                    ) : (
                      <div className="text-center">
                        <svg
                          className="mx-auto h-12 w-12 text-slate-400 dark:text-slate-500"
                          stroke="currentColor"
                          fill="none"
                          viewBox="0 0 48 48"
                        >
                          <path
                            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <p className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">Thả ảnh vào đây</p>
                        <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">hoặc nhấn để chọn tệp</p>
                        <button
                          type="button"
                          onClick={() => editCoverInputRef.current?.click()}
                          className="mt-4 px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                        >
                          Select Image
                        </button>
                        <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 font-semibold">JPEG, PNG, WEBP • Tối đa 5MB</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Access Control Modal */}
      <Modal
        open={accessControlModalOpen}
        onClose={() => setAccessControlModalOpen(false)}
        title="Access Control"
        subtitle={selected ? `Set visibility for "${selected.title}"` : 'Set book visibility'}
        width="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => setAccessControlModalOpen(false)}>Hủy</SecondaryButton>
            <PrimaryButton onClick={() => void handleAccessControlSave()} disabled={accessControlSaving}>
              {accessControlSaving ? 'Đang lưu...' : 'Lưu'}
            </PrimaryButton>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-sm font-semibold text-slate-700">Ai có thể xem sách này?</p>
          <select
            value={accessControlVisibility}
            onChange={(e) => setAccessControlVisibility(e.target.value as 'PRIVATE' | 'GLOBAL')}
            className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm font-semibold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500"
          >
            <option value="PRIVATE">Riêng tư — Chỉ bạn (tác giả)</option>
            <option value="GLOBAL">Công khai — Hiện trong thư viện chung (sau khi duyệt)</option>
          </select>
          <p className="text-xs text-slate-500 font-semibold">
            PRIVATE: only authors. GLOBAL: appears in approved library for students.
          </p>
        </div>
      </Modal>

      {/* Action Modal for Rejected/Update Required/Pending Books (Semi-Editable) */}
      <Modal
        open={actionModalOpen}
        onClose={() => {
          setActionModalOpen(false)
          setActionModalBook(null)
          setActionModalEditing(false)
          setActionModalEditData(null)
          setFormError(null)
        }}
        title={
          actionModalBook?.approval_status === 'REJECTED' 
            ? 'Book Rejected' 
            : actionModalBook?.approval_status === 'UPDATE_REQUIRED'
            ? 'Changes Requested'
            : actionModalBook?.approval_status === 'PENDING'
            ? 'Hủy gửi duyệt'
            : 'Book Action'
        }
        subtitle={
          actionModalBook?.approval_status === 'REJECTED' 
            ? 'Bản gửi của bạn bị từ chối. Xem phản hồi và chỉnh sửa bên dưới.' 
            : actionModalBook?.approval_status === 'UPDATE_REQUIRED'
            ? 'Quản trị yêu cầu chỉnh sửa. Xem phản hồi và cập nhật sách bên dưới.'
            : actionModalBook?.approval_status === 'PENDING'
            ? 'Cancel this submission? The book will return to draft status.'
            : 'Review and manage your book'
        }
        width="max-w-4xl"
        footer={
          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              {actionModalBook && (actionModalBook.approval_status === 'REJECTED' || actionModalBook.approval_status === 'UPDATE_REQUIRED') && !actionModalEditing && (
                <SecondaryButton onClick={() => {
                  setActionModalOpen(false)
                  setActionModalEditing(false)
                  setActionModalEditData(null)
                  setFormError(null)
                  // Set selected book and initialize new version data BEFORE opening (pass book to avoid stale state)
                  setSelected(actionModalBook)
                  setNewVersionPdfFile(null)
                  setFormError(null)
                  setShowComparison(false)
                  initializeNewVersionData(actionModalBook)
                  setUploadVersionModalOpen(true)
                  setActionModalBook(null)
                }}>
                  Upload new version
                </SecondaryButton>
              )}
            </div>
            <div className="flex gap-2">
              <SecondaryButton onClick={() => {
                setActionModalOpen(false)
                setActionModalBook(null)
                setActionModalEditing(false)
                setActionModalEditData(null)
                setFormError(null)
              }}>
                Đóng
              </SecondaryButton>
              {actionModalBook?.approval_status === 'PENDING' && (
                <PrimaryButton 
                  onClick={async () => {
                    if (!actionModalBook) return
                    await handleCancelSubmission(actionModalBook.id)
                    setActionModalOpen(false)
                    setActionModalBook(null)
                  }}
                  disabled={formLoading}
                >
                  {formLoading ? 'Đang hủy...' : 'Hủy gửi duyệt'}
                </PrimaryButton>
              )}
              {actionModalEditing && actionModalEditData && (
                <PrimaryButton 
                  onClick={async () => {
                    if (!actionModalBook || !actionModalEditData) return
                    try {
                      setFormLoading(true)
                      setFormError(null)
                      
                      const updateData: UpdateBookRequest = {}
                      if (actionModalEditData.title !== actionModalBook.title) {
                        updateData.title = actionModalEditData.title
                      }
                      if (actionModalEditData.description !== (actionModalBook.description || '')) {
                        updateData.description = actionModalEditData.description
                      }
                      if (JSON.stringify(actionModalEditData.tags) !== JSON.stringify(actionModalBook.tags || [])) {
                        updateData.tags = actionModalEditData.tags
                      }

                      if (Object.keys(updateData).length > 0) {
                        await updateBook(actionModalBook.id, updateData)
                      }

                      await load()
                      const updatedBooks = await getStaffBooks()
                      const updatedBook = updatedBooks?.find(b => b.id === actionModalBook.id)
                      if (updatedBook) {
                        setActionModalBook(updatedBook)
                      }
                      
                      setActionModalEditing(false)
                      setFormError(null)
                    } catch (e: any) {
                      setFormError(e?.message || 'Không thể cập nhật sách')
                    } finally {
                      setFormLoading(false)
                    }
                  }}
                  disabled={formLoading}
                >
                  {formLoading ? 'Đang lưu...' : 'Lưu thay đổi'}
                </PrimaryButton>
              )}
            </div>
          </div>
        }
      >
        {!actionModalBook ? (
          <ErrorBanner message="Chưa chọn sách" />
        ) : (
          <div className="space-y-6">
            {formError && <ErrorBanner message={formError} />}

            {/* Book Info & Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Thông tin sách</p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Tiêu đề</label>
                    {actionModalEditing ? (
                      <input
                        value={actionModalEditData?.title || ''}
                        onChange={(e) => actionModalEditData && setActionModalEditData({ ...actionModalEditData, title: e.target.value })}
                        className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                      />
                    ) : (
                      <input
                        value={actionModalBook.title || ''}
                        disabled
                        className="w-full bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 opacity-60"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Mô tả</label>
                    {actionModalEditing ? (
                      <textarea
                        value={actionModalEditData?.description || ''}
                        onChange={(e) => actionModalEditData && setActionModalEditData({ ...actionModalEditData, description: e.target.value })}
                        rows={4}
                        className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 resize-none"
                      />
                    ) : (
                      <textarea
                        value={actionModalBook.description || ''}
                        disabled
                        rows={4}
                        className="w-full bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 opacity-60 resize-none"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Nhãn</label>
                    {actionModalEditing ? (
                      <TagSelector
                        selectedTags={actionModalEditData?.tags || []}
                        onChange={(tags) => actionModalEditData && setActionModalEditData({ ...actionModalEditData, tags })}
                        disabled={false}
                      />
                    ) : (
                      <div className="bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-2.5 min-h-[60px] opacity-60">
                        {actionModalBook.tags && Array.isArray(actionModalBook.tags) && actionModalBook.tags.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {actionModalBook.tags.map((tag) => (
                              <Pill key={tag}>{tag}</Pill>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">Chưa có nhãn</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Trạng thái & phản hồi</p>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Trạng thái</label>
                    <div className="flex items-center gap-2">
                      <Pill tone={statusTone(actionModalBook.approval_status) as any}>
                        {actionModalBook.approval_status === 'UPDATE_REQUIRED' ? 'UPDATE REQUIRED' : actionModalBook.approval_status}
                      </Pill>
                    </div>
                  </div>

                  {(actionModalBook.approval_status === 'REJECTED' || actionModalBook.approval_status === 'UPDATE_REQUIRED') && actionModalBook.rejection_reason && (
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">
                        {actionModalBook.approval_status === 'REJECTED' ? 'Rejection Reason' : 'Requested Changes'}
                      </label>
                      <div className={`rounded-xl border p-4 ${
                        actionModalBook.approval_status === 'REJECTED' 
                          ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20' 
                          : 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20'
                      }`}>
                        <p className={`text-sm font-semibold whitespace-pre-wrap leading-relaxed ${
                          actionModalBook.approval_status === 'REJECTED' ? 'text-red-800 dark:text-red-300' : 'text-amber-800 dark:text-amber-200'
                        }`}>
                          {actionModalBook.rejection_reason}
                        </p>
                      </div>
                    </div>
                  )}

                  {actionModalBook.approval_status === 'PENDING' && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4">
                      <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
                        This book is currently pending admin approval. You can cancel the submission to return it to draft status.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Lịch sử phiên bản */}
            <div className="space-y-4">
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Lịch sử phiên bản</p>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-600 flex items-center justify-between">
                  <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Lịch sử</p>
                  <Pill tone={statusTone(actionModalBook.approval_status) as any}>{actionModalBook.approval_status}</Pill>
                </div>
                <div className="p-4 space-y-4 text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {actionModalBook.version_history && actionModalBook.version_history.length > 0 ? (
                    [...actionModalBook.version_history].sort((a, b) => {
                      const aDate = a.submitted_at ? new Date(a.submitted_at).getTime() : 0
                      const bDate = b.submitted_at ? new Date(b.submitted_at).getTime() : 0
                      return bDate - aDate
                    }).map((vh, idx) => {
                      let statusText = ''
                      let statusToneColor = 'slate'
                      if (vh.status === 'PENDING') {
                        statusText = 'Chờ duyệt'
                        statusToneColor = 'amber'
                      } else if (vh.status === 'APPROVED') {
                        statusText = 'Đã duyệt'
                        statusToneColor = 'emerald'
                      } else if (vh.status === 'FAILED_APPROVAL') {
                        statusText = 'Từ chối'
                        statusToneColor = 'red'
                      } else if (vh.status === 'CANCELLED') {
                        statusText = 'Đã hủy'
                        statusToneColor = 'slate'
                      } else if (vh.status === 'REJECTED') {
                        statusText = 'Từ chối'
                        statusToneColor = 'red'
                      }
                      const isCurrent = String(vh.version_number || '').toLowerCase() === String(actionModalBook?.version || '').toLowerCase()
                      return (
                        <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50/50 dark:bg-slate-800/50 p-3 space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{vh.version_number}</span>
                              <Pill tone={statusToneColor as any}>{statusText}</Pill>
                              {isCurrent && <span className="text-xs text-blue-600 dark:text-blue-400 font-extrabold">(hiện tại)</span>}
                            </div>
                            <span className="text-slate-500 dark:text-slate-400 text-xs">
                              {vh.submitted_at ? new Date(vh.submitted_at).toLocaleString('vi-VN') : '—'}
                              {vh.reviewed_at && ` · Duyệt: ${new Date(vh.reviewed_at).toLocaleString('vi-VN')}`}
                            </span>
                          </div>
                          {vh.change_log && (
                            <p className="text-xs text-slate-600 dark:text-slate-400 font-normal whitespace-pre-wrap">{vh.change_log}</p>
                          )}
                          {(vh.status === 'FAILED_APPROVAL' || vh.status === 'REJECTED') && vh.rejection_reason && (
                            <p className="text-xs text-red-600 dark:text-red-400 font-normal whitespace-pre-wrap border-l-2 border-red-300 dark:border-red-700 pl-2">Lý do: {vh.rejection_reason}</p>
                          )}
                        </div>
                      )
                    })
                  ) : (
                    <div className="flex items-center justify-between py-1">
                      <span className="text-slate-500 dark:text-slate-400">Chưa có lịch sử phiên bản</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">Gửi duyệt để tạo bản ghi</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Feedback Modal for Rejected/Update Required Books */}
      <Modal
        open={feedbackModalOpen}
        onClose={() => {
          setFeedbackModalOpen(false)
          setSelected(null)
        }}
        title={selected?.approval_status === 'REJECTED' ? 'Sách bị từ chối' : 'Yêu cầu chỉnh sửa'}
        subtitle={selected?.approval_status === 'REJECTED' 
          ? 'Bản gửi của bạn bị từ chối. Vui lòng xem phản hồi bên dưới.' 
          : 'Quản trị yêu cầu chỉnh sửa sách. Vui lòng xem và cập nhật theo hướng dẫn.'}
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => {
              setFeedbackModalOpen(false)
              setSelected(null)
            }}>
              Đóng
            </SecondaryButton>
            <PrimaryButton onClick={() => {
              setFeedbackModalOpen(false)
              // Open upload new version modal - pass selected so data initializes correctly
              setNewVersionPdfFile(null)
              setFormError(null)
              setShowComparison(false)
              initializeNewVersionData(selected)
              setUploadVersionModalOpen(true)
            }}>
              Tải lên phiên bản mới
            </PrimaryButton>
          </div>
        }
      >
        {!selected ? (
          <ErrorBanner message="Chưa chọn sách" />
        ) : (
          <div className="space-y-6">
            {/* Book Info */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 p-4">
              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">Sách</p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{selected.title}</p>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">Tác giả: {selected.author}</p>
            </div>

            {/* Status Badge */}
            <div className="flex items-center gap-3">
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Trạng thái:</p>
              <Pill tone={statusTone(selected.approval_status) as any}>
                {selected.approval_status === 'UPDATE_REQUIRED' ? 'UPDATE REQUIRED' : selected.approval_status}
              </Pill>
            </div>

            {/* Feedback Message */}
            <div className={`rounded-2xl border p-6 ${
              selected.approval_status === 'REJECTED' 
                ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20' 
                : 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20'
            }`}>
              <div className="flex items-start gap-3 mb-4">
                <svg 
                  className={`w-6 h-6 flex-shrink-0 ${
                    selected.approval_status === 'REJECTED' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                  }`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24"
                >
                  <path 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    strokeWidth={2} 
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" 
                  />
                </svg>
                <div className="flex-1">
                  <p className={`text-sm font-extrabold mb-2 ${
                    selected.approval_status === 'REJECTED' ? 'text-red-900 dark:text-red-300' : 'text-amber-900 dark:text-amber-200'
                  }`}>
                    {selected.approval_status === 'REJECTED' 
                      ? 'Lý do từ chối:' 
                      : 'Nội dung cần chỉnh:'}
                  </p>
                  <p className={`text-sm font-semibold whitespace-pre-wrap leading-relaxed ${
                    selected.approval_status === 'REJECTED' ? 'text-red-800 dark:text-red-300' : 'text-amber-800 dark:text-amber-200'
                  }`}>
                    {selected.rejection_reason}
                  </p>
                </div>
              </div>
            </div>

            {/* Conditional Approval Info */}
            {selected.approval_status === 'APPROVED' && selected.approval_conditions && (
              <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-6">
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 flex-shrink-0 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div className="flex-1">
                    <p className="text-sm font-extrabold text-blue-900 dark:text-blue-200 mb-2">Điều kiện duyệt:</p>
                    <p className="text-sm font-semibold text-blue-800 dark:text-blue-200 whitespace-pre-wrap leading-relaxed">
                      {selected.approval_conditions}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Action Guidance */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 p-4">
              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-3">Bước tiếp theo</p>
              <ul className="space-y-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
                {selected.approval_status === 'REJECTED' ? (
                  <>
                    <li className="flex items-start gap-2">
                      <span className="text-slate-400">•</span>
                      <span>Đọc kỹ lý do từ chối</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-slate-400">•</span>
                      <span>Chỉnh sửa sách theo yêu cầu</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-slate-400">•</span>
                      <span>Khi sẵn sàng, gửi phiên bản mới để duyệt</span>
                    </li>
                  </>
                ) : (
                  <>
                    <li className="flex items-start gap-2">
                      <span className="text-slate-400">•</span>
                      <span>Xem các thay đổi được yêu cầu</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-slate-400">•</span>
                      <span>Cập nhật sách theo phản hồi</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-slate-400">•</span>
                      <span>Gửi lại duyệt khi đã hoàn tất chỉnh sửa</span>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        )}
      </Modal>

      {/* Upload New Version Modal */}
      <Modal
        open={uploadVersionModalOpen}
        onClose={() => {
          setUploadVersionModalOpen(false)
          setNewVersionPdfFile(null)
          setNewVersionData(null)
          setFormError(null)
          setShowComparison(false)
        }}
        title="Tải lên phiên bản mới"
        subtitle={selected ? `Gửi phiên bản mới cho "${selected.title}" — cần quản trị duyệt` : 'Gửi phiên bản mới — cần quản trị duyệt'}
        width="max-w-6xl"
        footer={
          <div className="flex justify-between items-center">
            <SecondaryButton 
              onClick={() => setShowComparison(!showComparison)}
              disabled={!newVersionPdfFile && !selected?.file_url}
            >
              {showComparison ? 'Ẩn so sánh' : 'Hiện so sánh'}
            </SecondaryButton>
            <div className="flex gap-2">
              <SecondaryButton onClick={() => {
                setUploadVersionModalOpen(false)
                setNewVersionPdfFile(null)
                setNewVersionData(null)
                setFormError(null)
                setShowComparison(false)
              }}>
                Hủy
              </SecondaryButton>
              <PrimaryButton 
                onClick={() => void handleUploadNewVersion()}
                disabled={formLoading || newVersionPdfUploading || !newVersionData}
              >
                {formLoading ? 'Đang gửi...' : 'Gửi duyệt'}
              </PrimaryButton>
            </div>
          </div>
        }
      >
        {!selected || !newVersionData ? (
          <ErrorBanner message="Chưa chọn sách" />
        ) : (
          <div className="space-y-6">
            {formError && <ErrorBanner message={formError} />}

            {showComparison && (newVersionPdfFile || selected.file_url) && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700/50 p-4">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">So sánh tệp</p>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Xem song song tệp hiện tại và tệp mới</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full bg-emerald-500"></div>
                      <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">Current File</p>
                    </div>
                    {selected.file_url ? (
                      <div className="border-2 border-emerald-200 dark:border-emerald-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-700/50">
                        <iframe
                          src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${selected.file_url}#toolbar=0`}
                          className="w-full h-[500px]"
                          title="Current PDF"
                        />
                      </div>
                    ) : (
                      <div className="h-[500px] border-2 border-slate-200 dark:border-slate-600 rounded-xl flex items-center justify-center bg-slate-50 dark:bg-slate-700/50">
                        <p className="text-sm font-semibold text-slate-400 dark:text-slate-500">No current file</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full bg-blue-500"></div>
                      <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400 dark:text-slate-500">New File</p>
                    </div>
                    {newVersionPdfFile ? (
                      <div className="border-2 border-blue-200 dark:border-blue-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-700/50">
                        <iframe
                          src={`${URL.createObjectURL(newVersionPdfFile)}#toolbar=0`}
                          className="w-full h-[500px]"
                          title="New PDF"
                        />
                      </div>
                    ) : (
                      <div className="h-[500px] border-2 border-slate-200 dark:border-slate-600 rounded-xl flex items-center justify-center bg-slate-50 dark:bg-slate-700/50">
                        <p className="text-sm font-semibold text-slate-400 dark:text-slate-500">No new file selected</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <strong>Note:</strong> This is a visual comparison. For detailed text differences, please review the files manually. PDF highlighting and diff detection requires specialized tools.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Current File Section */}
              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Current File</p>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 p-6">
                  {selected.file_url ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-center">
                        <svg className="h-16 w-16 text-emerald-500 dark:text-emerald-400" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 18h12V6h-4V2H4v16zm-2 1V0h12l4 4v16H2v-1z" />
                        </svg>
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">PDF hiện tại</p>
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 truncate mt-1" title={selected.file_url}>
                          {(selected.file_url as string).split('/').pop() || 'PDF file'}
                        </p>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-2">Version: {selected.version || 'v1'}</p>
                      </div>
                      <a
                        href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${selected.file_url}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600 text-center"
                      >
                        View Current File
                      </a>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <p className="text-sm font-semibold text-slate-400 dark:text-slate-500">No current file</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Update File Section */}
              <div className="space-y-4">
                <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Cập nhật tệp</p>
                <div
                  onDragEnter={(e) => {
                    e.preventDefault()
                    setNewVersionPdfDragActive(true)
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault()
                    setNewVersionPdfDragActive(false)
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleNewVersionPdfDrop}
                  className={`relative rounded-2xl border-2 border-dashed p-6 transition-colors ${
                    newVersionPdfDragActive
                      ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/30'
                      : 'border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-500'
                  }`}
                >
                  <input
                    ref={newVersionPdfInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleNewVersionPdfUpload(file)
                    }}
                    className="hidden"
                  />
                  
                  {newVersionPdfUploading ? (
                    <div className="text-center py-4">
                      <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-solid border-blue-500 border-r-transparent"></div>
                      <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Preparing PDF...</p>
                    </div>
                  ) : newVersionPdfFile ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-center">
                        <svg className="h-16 w-16 text-blue-500 dark:text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M4 18h12V6h-4V2H4v16zm-2 1V0h12l4 4v16H2v-1z" />
                        </svg>
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">{newVersionPdfFile.name}</p>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{formatFileSize(newVersionPdfFile.size)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewVersionPdfFile(null)
                          if (newVersionPdfInputRef.current) {
                            newVersionPdfInputRef.current.value = ''
                          }
                        }}
                        className="w-full px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                      >
                        Remove & Select Different File
                      </button>
                    </div>
                  ) : (
                    <div className="text-center">
                      <svg
                        className="mx-auto h-12 w-12 text-slate-400 dark:text-slate-500"
                        stroke="currentColor"
                        fill="none"
                        viewBox="0 0 48 48"
                      >
                        <path
                          d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <p className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">Thả tệp PDF vào đây</p>
                      <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">hoặc nhấn để chọn tệp</p>
                      <button
                        type="button"
                        onClick={() => newVersionPdfInputRef.current?.click()}
                        className="mt-4 px-4 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-600"
                      >
                        Chọn tệp PDF
                      </button>
                      <p className="mt-3 text-xs text-slate-400 dark:text-slate-500 font-semibold">Tối đa: 50MB</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Metadata Update Section */}
            <div className="space-y-6">
              <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">Cập nhật thông tin</p>
              <div className="grid grid-cols-1 gap-6">
                {/* Title */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Tiêu đề</label>
                  <input
                    value={newVersionData.title}
                    onChange={(e) => setNewVersionData({ ...newVersionData, title: e.target.value })}
                    placeholder="Nhập tiêu đề sách"
                    className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                  />
                  {newVersionData.title !== selected.title && (
                    <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                      <p className="text-xs font-semibold text-blue-800 dark:text-blue-200">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300">{selected.title || '(empty)'}</span>
                        <span className="mx-2 text-blue-500 dark:text-blue-400">----&gt;</span>
                        <span className="font-extrabold text-blue-700 dark:text-blue-300">{newVersionData.title || '(empty)'}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Price */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Giá (VNĐ)</label>
                  <input
                    value={formatPrice(newVersionData.price_vnd)}
                    onChange={(e) => {
                      const numericValue = e.target.value.replace(/[^\d]/g, '')
                      const parsedValue = numericValue ? parseInt(numericValue, 10) : 0
                      setNewVersionData({ ...newVersionData, price_vnd: parsedValue })
                    }}
                    placeholder="0đ"
                    className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400"
                  />
                  {newVersionData.price_vnd !== (selected.price_vnd || 0) && (
                    <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                      <p className="text-xs font-semibold text-blue-800 dark:text-blue-200">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300">{formatPrice(selected.price_vnd || 0)}</span>
                        <span className="mx-2 text-blue-500 dark:text-blue-400">----&gt;</span>
                        <span className="font-extrabold text-blue-700 dark:text-blue-300">{formatPrice(newVersionData.price_vnd)}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Mô tả</label>
                  <textarea
                    value={newVersionData.description}
                    onChange={(e) => setNewVersionData({ ...newVersionData, description: e.target.value })}
                    placeholder="Nhập mô tả sách"
                    rows={4}
                    className="w-full bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:ring-4 focus:ring-blue-500/10 dark:focus:ring-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 resize-none"
                  />
                  {newVersionData.description !== (selected.description || '') && (
                    <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                      <p className="text-xs font-semibold text-blue-800 dark:text-blue-200">
                        <span className="font-extrabold text-slate-700 dark:text-slate-300">{(selected.description || '(empty)').substring(0, 50)}{selected.description && selected.description.length > 50 ? '...' : ''}</span>
                        <span className="mx-2 text-blue-500 dark:text-blue-400">----&gt;</span>
                        <span className="font-extrabold text-blue-700 dark:text-blue-300">{(newVersionData.description || '(empty)').substring(0, 50)}{newVersionData.description && newVersionData.description.length > 50 ? '...' : ''}</span>
                      </p>
                    </div>
                  )}
                </div>

                {/* Tags */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-2">Nhãn</label>
                  <TagSelector
                    selectedTags={newVersionData.tags}
                    onChange={(tags) => setNewVersionData({ ...newVersionData, tags })}
                    disabled={false}
                  />
                  {JSON.stringify(newVersionData.tags) !== JSON.stringify(selected.tags || []) && (
                    <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                      <p className="text-xs font-semibold text-blue-800 dark:text-blue-200 mb-2">Xem trước:</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex flex-wrap gap-2">
                          {(selected.tags && Array.isArray(selected.tags) && selected.tags.length > 0 ? selected.tags : ['(no tags)']).map((tag) => (
                            <Pill key={tag} tone="slate">{tag}</Pill>
                          ))}
                        </div>
                        <span className="text-blue-500 font-extrabold">----&gt;</span>
                        <div className="flex flex-wrap gap-2">
                          {(newVersionData.tags.length > 0 ? newVersionData.tags : ['(no tags)']).map((tag) => (
                            <Pill key={tag} tone="blue">{tag}</Pill>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Approval Notice */}
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 p-4">
              <div className="flex items-start gap-3">
                <svg className="w-6 h-6 flex-shrink-0 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-extrabold text-amber-900 dark:text-amber-200 mb-2">Admin Approval Required</p>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-200/90">
                    This new version will be submitted for admin review. Changes will not be applied until approved. 
                    The book status will change to "PENDING" while awaiting approval.
                  </p>
                </div>
              </div>
            </div>

            {/* Changes Summary */}
            <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 p-4">
              <p className="text-sm font-extrabold text-blue-900 dark:text-blue-200 mb-3">Changes Summary</p>
              <div className="space-y-2 text-sm font-semibold">
                {newVersionPdfFile && (
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>PDF file will be submitted for update (pending approval)</span>
                  </div>
                )}
                {newVersionData.title !== selected.title && (
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Title change will be submitted (pending approval)</span>
                  </div>
                )}
                {newVersionData.price_vnd !== (selected.price_vnd || 0) && (
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Price change will be submitted (pending approval)</span>
                  </div>
                )}
                {newVersionData.description !== (selected.description || '') && (
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Description change will be submitted (pending approval)</span>
                  </div>
                )}
                {JSON.stringify(newVersionData.tags) !== JSON.stringify(selected.tags || []) && (
                  <div className="flex items-center gap-2 text-blue-800 dark:text-blue-200">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <span>Tags change will be submitted (pending approval)</span>
                  </div>
                )}
                {!newVersionPdfFile && 
                 newVersionData.title === selected.title &&
                 newVersionData.price_vnd === (selected.price_vnd || 0) &&
                 newVersionData.description === (selected.description || '') &&
                 JSON.stringify(newVersionData.tags) === JSON.stringify(selected.tags || []) && (
                  <div className="text-amber-800 dark:text-amber-200">
                    No changes detected. Make at least one change to create a new version.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}


