
import { useEffect, useState, type FormEvent } from 'react';

import {
  ArrowLeft,
  Plus,
  RefreshCw,
  Search,
  Tags,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Building2,
} from 'lucide-react';

import { auth } from '../lib/firebase';

interface Department {
  id: string;
  name: string;
  code: string;
  status: string;
}

interface ComplaintCategory {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  departmentName: string;
  status: string;
}

interface Props {
  onBack: () => void;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AdminComplaintCategoryManagement({
  onBack,
}: Props) {
  const [categories, setCategories] = useState<ComplaintCategory[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [selectedDepartments, setSelectedDepartments] = useState<
    Record<string, string>
  >({});

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Get Firebase authentication token.
  const getAuthToken = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error('Please sign in again.');
    }

    return currentUser.getIdToken();
  };

  // Fetch categories and departments.
  const fetchData = async () => {
    setLoading(true);
    setError('');

    try {
      const token = await getAuthToken();

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [categoryResponse, departmentResponse] =
        await Promise.all([
          fetch(`${API_BASE_URL}/admin/complaint-categories`, {
            headers,
          }),
          fetch(`${API_BASE_URL}/admin/departments`, {
            headers,
          }),
        ]);

      const categoryResult = await categoryResponse.json();
      const departmentResult = await departmentResponse.json();

      if (!categoryResponse.ok || !categoryResult.success) {
        throw new Error(
          categoryResult.message || 'Unable to retrieve categories.'
        );
      }

      if (!departmentResponse.ok || !departmentResult.success) {
        throw new Error(
          departmentResult.message || 'Unable to retrieve departments.'
        );
      }

      setCategories(categoryResult.categories || []);

      const activeDepartments = (
        departmentResult.departments || []
      ).filter(
        (department: Department) => department.status === 'active'
      );

      setDepartments(activeDepartments);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load complaint categories.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  // Create a new complaint category.
  const handleCreateCategory = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const token = await getAuthToken();

      const response = await fetch(
        `${API_BASE_URL}/admin/complaint-categories`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name,
            code,
            departmentId,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to create category.'
        );
      }

      setSuccess('Complaint category created successfully!');

      setName('');
      setCode('');
      setDepartmentId('');
      setShowForm(false);

      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create category.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Update the department assigned to an existing category.
  const handleUpdateMapping = async (category: ComplaintCategory) => {
    const selectedDepartment =
      selectedDepartments[category.id] ?? category.departmentId;

    if (!selectedDepartment) {
      setError('Please select a department.');
      return;
    }

    setError('');
    setSuccess('');
    setUpdatingId(category.id);

    try {
      const token = await getAuthToken();

      const response = await fetch(
        `${API_BASE_URL}/admin/complaint-categories/${encodeURIComponent(
          category.id
        )}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            departmentId: selectedDepartment,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to update department mapping.'
        );
      }

      setSuccess(
        `Department mapping updated for ${category.name}.`
      );

      await fetchData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update mapping.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredCategories = categories.filter((category) => {
    const searchText = search.toLowerCase();

    return (
      category.name.toLowerCase().includes(searchText) ||
      category.code.toLowerCase().includes(searchText) ||
      category.departmentName.toLowerCase().includes(searchText)
    );
  });

  return (
    <div style={styles.page}>
      {/* Back Button */}
      <button
        type="button"
        style={styles.backButton}
        onClick={onBack}
      >
        <ArrowLeft size={18} />
        Back to Dashboard
      </button>

      {/* Header */}
      <header style={styles.header}>
        <div style={styles.headingGroup}>
          <div style={styles.headingIcon}>
            <Tags size={27} />
          </div>

          <div>
            <h1 style={styles.title}>
              Complaint Category Management
            </h1>

            <p style={styles.subtitle}>
              Configure automatic complaint routing between departments.
            </p>
          </div>
        </div>

        <button
          type="button"
          style={styles.addButton}
          onClick={() => {
            setError('');
            setSuccess('');
            setShowForm(true);
          }}
          disabled={departments.length === 0}
        >
          <Plus size={18} />
          Add Category
        </button>
      </header>

      {/* Messages */}
      {success && (
        <div style={styles.successMessage}>
          <CheckCircle2 size={19} />
          <span>{success}</span>

          <button
            type="button"
            style={styles.closeMessage}
            onClick={() => setSuccess('')}
          >
            <X size={17} />
          </button>
        </div>
      )}

      {error && (
        <div style={styles.errorMessage}>
          <AlertCircle size={19} />
          <span>{error}</span>
        </div>
      )}

      {/* Summary */}
      <div style={styles.summaryCard}>
        <div style={styles.summaryIcon}>
          <Tags size={24} />
        </div>

        <div>
          <p style={styles.summaryLabel}>
            TOTAL CATEGORIES
          </p>

          <h2 style={styles.summaryValue}>
            {categories.length}
          </h2>
        </div>
      </div>

      {/* Category List */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              All Complaint Categories
            </h2>

            <p style={styles.sectionSubtitle}>
              Manage category-to-department mappings.
            </p>
          </div>

          <button
            type="button"
            style={styles.refreshButton}
            onClick={() => void fetchData()}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              style={{
                animation: loading
                  ? 'spin 1s linear infinite'
                  : 'none',
              }}
            />
            Refresh
          </button>
        </div>

        {/* Search */}
        <div style={styles.searchContainer}>
          <Search size={19} color="#64748b" />

          <input
            type="text"
            placeholder="Search categories..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={styles.searchInput}
          />
        </div>

        {/* Loading */}
        {loading ? (
          <div style={styles.loadingState}>
            <Loader2 size={28} />
            <p>Loading categories...</p>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div style={styles.emptyState}>
            <Tags size={38} color="#94a3b8" />

            <h3>
              {categories.length === 0
                ? 'No complaint categories created'
                : 'No matching categories'}
            </h3>

            <p>
              {categories.length === 0
                ? 'Click Add Category to configure your first category.'
                : 'Try searching with a different name or code.'}
            </p>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Category</th>
                  <th style={styles.th}>Category Code</th>
                  <th style={styles.th}>Assigned Department</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredCategories.map((category) => (
                  <tr key={category.id}>
                    <td style={styles.td}>
                      <div style={styles.categoryCell}>
                        <div style={styles.smallIcon}>
                          <Tags size={18} />
                        </div>

                        <strong>{category.name}</strong>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <span style={styles.codeBadge}>
                        {category.code.toUpperCase()}
                      </span>
                    </td>

                    <td style={styles.td}>
                      <div style={styles.mappingControls}>
                        <Building2 size={16} color="#64748b" />

                        <select
                          style={styles.select}
                          value={
                            selectedDepartments[category.id] ??
                            category.departmentId
                          }
                          onChange={(event) =>
                            setSelectedDepartments((current) => ({
                              ...current,
                              [category.id]: event.target.value,
                            }))
                          }
                          disabled={updatingId !== null}
                        >
                          <option value="">
                            Select department
                          </option>

                          {departments.map((department) => (
                            <option
                              key={department.id}
                              value={department.id}
                            >
                              {department.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    <td style={styles.td}>
                      <button
                        type="button"
                        style={styles.updateButton}
                        onClick={() =>
                          void handleUpdateMapping(category)
                        }
                        disabled={
                          updatingId !== null ||
                          !(
                            selectedDepartments[category.id] ??
                            category.departmentId
                          )
                        }
                      >
                        {updatingId === category.id
                          ? 'Saving...'
                          : 'Update Mapping'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {departments.length === 0 && !loading && (
          <p style={styles.warningText}>
            Create at least one active department before adding complaint
            categories.
          </p>
        )}
      </section>

      {/* Create Category Modal */}
      {showForm && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <div style={styles.modalHeader}>
              <div>
                <h2 style={styles.modalTitle}>
                  Add Complaint Category
                </h2>

                <p style={styles.modalSubtitle}>
                  Select the department responsible for this category.
                </p>
              </div>

              <button
                type="button"
                style={styles.modalClose}
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleCreateCategory}>
              <div style={styles.field}>
                <label style={styles.label}>
                  Category Name
                </label>

                <input
                  type="text"
                  style={styles.input}
                  placeholder="e.g. Electrical Fault"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  disabled={saving}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Category Code
                </label>

                <input
                  type="text"
                  style={styles.input}
                  placeholder="e.g. electrical_fault"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  minLength={2}
                  maxLength={50}
                  pattern="[A-Za-z0-9_-]+"
                  title="Use only letters, numbers, hyphens and underscores."
                  required
                  disabled={saving}
                />

                <p style={styles.fieldHint}>
                  Use a unique code without spaces.
                </p>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>
                  Responsible Department
                </label>

                <select
                  style={styles.input}
                  value={departmentId}
                  onChange={(event) =>
                    setDepartmentId(event.target.value)
                  }
                  required
                  disabled={saving}
                >
                  <option value="">
                    Select a department
                  </option>

                  {departments.map((department) => (
                    <option
                      key={department.id}
                      value={department.id}
                    >
                      {department.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.modalActions}>
                <button
                  type="button"
                  style={styles.cancelButton}
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  style={styles.submitButton}
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      Create Category
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    background: '#f5f7fb',
    padding: '32px',
    maxWidth: '1450px',
    margin: '0 auto',
    color: '#172b4d',
    boxSizing: 'border-box',
  },

  backButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    border: 'none',
    background: 'transparent',
    color: '#2563eb',
    cursor: 'pointer',
    fontWeight: 600,
    marginBottom: '25px',
    padding: 0,
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '20px',
    marginBottom: '28px',
  },

  headingGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '15px',
  },

  headingIcon: {
    width: '54px',
    height: '54px',
    borderRadius: '13px',
    background: '#eff6ff',
    color: '#2563eb',
    display: 'grid',
    placeItems: 'center',
  },

  title: {
    margin: 0,
    fontSize: '26px',
  },

  subtitle: {
    margin: '7px 0 0',
    color: '#64748b',
    fontSize: '14px',
  },

  addButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    padding: '13px 19px',
    background: '#17365c',
    color: '#fff',
    border: 'none',
    borderRadius: '9px',
    cursor: 'pointer',
    fontWeight: 600,
  },

  successMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    background: '#ecfdf5',
    color: '#047857',
    borderRadius: '9px',
    marginBottom: '18px',
    fontSize: '13px',
  },

  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '13px',
    background: '#fef2f2',
    color: '#b91c1c',
    borderRadius: '9px',
    marginBottom: '18px',
    fontSize: '13px',
  },

  closeMessage: {
    marginLeft: 'auto',
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    cursor: 'pointer',
  },

  summaryCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '17px',
    background: '#fff',
    padding: '22px',
    border: '1px solid #e2e8f0',
    borderRadius: '14px',
    marginBottom: '30px',
    width: '260px',
  },

  summaryIcon: {
    width: '48px',
    height: '48px',
    display: 'grid',
    placeItems: 'center',
    background: '#eff6ff',
    color: '#2563eb',
    borderRadius: '12px',
  },

  summaryLabel: {
    fontSize: '10px',
    color: '#64748b',
    fontWeight: 700,
    letterSpacing: '1px',
    margin: 0,
  },

  summaryValue: {
    fontSize: '27px',
    margin: '5px 0 0',
  },

  section: {
    background: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: '15px',
    padding: '25px',
  },

  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '15px',
    marginBottom: '20px',
  },

  sectionTitle: {
    fontSize: '19px',
    margin: 0,
  },

  sectionSubtitle: {
    fontSize: '13px',
    color: '#64748b',
    marginTop: '6px',
  },

  refreshButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: '#fff',
    border: '1px solid #dbe3ed',
    borderRadius: '8px',
    padding: '10px 13px',
    color: '#334155',
    cursor: 'pointer',
  },

  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    border: '1px solid #dbe3ed',
    borderRadius: '9px',
    padding: '0 13px',
    maxWidth: '400px',
    marginBottom: '20px',
  },

  searchInput: {
    width: '100%',
    padding: '12px 0',
    border: 'none',
    outline: 'none',
    fontSize: '13px',
    background: 'transparent',
  },

  tableWrapper: {
    width: '100%',
    overflowX: 'auto',
  },

  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
    minWidth: '750px',
  },

  th: {
    padding: '14px',
    background: '#f8fafc',
    color: '#64748b',
    fontSize: '11px',
    fontWeight: 700,
    borderBottom: '1px solid #e2e8f0',
  },

  td: {
    padding: '15px 14px',
    fontSize: '13px',
    borderBottom: '1px solid #f1f5f9',
    color: '#334155',
  },

  categoryCell: {
    display: 'flex',
    alignItems: 'center',
    gap: '11px',
  },

  smallIcon: {
    width: '36px',
    height: '36px',
    borderRadius: '9px',
    background: '#eff6ff',
    color: '#2563eb',
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
  },

  codeBadge: {
    background: '#f1f5f9',
    color: '#334155',
    padding: '6px 9px',
    borderRadius: '6px',
    fontSize: '11px',
    fontWeight: 700,
  },

  mappingControls: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minWidth: '200px',
  },

  select: {
    padding: '10px',
    border: '1px solid #dbe3ed',
    borderRadius: '8px',
    background: '#fff',
    color: '#334155',
    fontSize: '12px',
    width: '100%',
  },

  updateButton: {
    padding: '10px 14px',
    background: '#17365c',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: '12px',
    whiteSpace: 'nowrap',
  },

  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '45px',
    color: '#64748b',
    gap: '10px',
  },

  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    padding: '45px 20px',
    color: '#64748b',
  },

  warningText: {
    color: '#b45309',
    fontSize: '12px',
    marginTop: '18px',
  },

  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(15, 23, 42, 0.55)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '20px',
    zIndex: 1000,
    overflowY: 'auto',
  },

  modal: {
    background: '#fff',
    width: '100%',
    maxWidth: '550px',
    borderRadius: '16px',
    padding: '28px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
    maxHeight: '90vh',
    overflowY: 'auto',
  },

  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '25px',
  },

  modalTitle: {
    fontSize: '20px',
    margin: 0,
  },

  modalSubtitle: {
    fontSize: '13px',
    color: '#64748b',
    marginTop: '7px',
  },

  modalClose: {
    background: 'transparent',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
  },

  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    marginBottom: '19px',
  },

  label: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#334155',
  },

  input: {
    padding: '13px',
    border: '1px solid #dbe3ed',
    borderRadius: '9px',
    outline: 'none',
    fontSize: '13px',
    color: '#172b4d',
    width: '100%',
    boxSizing: 'border-box',
  },

  fieldHint: {
    fontSize: '11px',
    color: '#94a3b8',
    margin: 0,
  },

  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '25px',
    flexWrap: 'wrap',
  },

  cancelButton: {
    padding: '12px 18px',
    border: '1px solid #dbe3ed',
    borderRadius: '8px',
    background: '#fff',
    color: '#334155',
    cursor: 'pointer',
    fontWeight: 600,
  },

  submitButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '12px 18px',
    border: 'none',
    borderRadius: '8px',
    background: '#17365c',
    color: '#fff',
    cursor: 'pointer',
    fontWeight: 600,
  },
};
