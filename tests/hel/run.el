;;; run.el --- run Helix Reps cases through real Hel -*- lexical-binding: t -*-
;; Usage: emacs --batch -l run.el INPUT.json  → one JSON object per line on stdout, prefixed "CASE ".
(require 'package)
(package-initialize)
(require 'hel)
(require 'json)
(transient-mark-mode 1)                 ; batch Emacs turns it off; Hel needs it to keep selections
(hel-mode 1)
(setq inhibit-message t)

(defun hr-event (tok)
  (cond ((string= tok "Esc") 'escape)
        ((string= tok "Space") ?\s)
        ((string= tok "Enter") ?\r)
        ((string= tok "Backspace") ?\d)
        ((string= tok "Tab") ?\t)
        ((string-prefix-p "A-" tok) (event-convert-list (list 'meta (aref tok 2))))
        ((string-prefix-p "C-" tok) (event-convert-list (list 'control (aref tok 2))))
        ((= (length tok) 1) (aref tok 0))
        (t (error "Unknown key %s" tok))))

(defun hr-setup (step)
  (when (get-buffer "drill") (kill-buffer "drill"))
  (switch-to-buffer (get-buffer-create "drill"))
  (if (equal (alist-get 'mode step) "conf") (conf-unix-mode) (text-mode))
  (setq kill-ring nil kill-ring-yank-pointer nil register-alist nil)
  (insert (alist-get 'text step))
  (setq buffer-undo-list nil)
  (let ((cs (alist-get 'cursors step)))
    ;; Real (primary) cursor first; the rest become Hel fake cursors.
    (dolist (c (cdr cs))
      (let ((m (alist-get 'mark c)))
        (hel-create-fake-cursor (1+ (alist-get 'point c)) (and m (1+ m)))))
    (let* ((c (car cs)) (m (alist-get 'mark c)))
      (deactivate-mark)
      (goto-char (1+ (alist-get 'point c)))
      (when m (push-mark (1+ m) t t))))
  (hel-normal-state 1))

(defun hr-state ()
  (cond ((bound-and-true-p hel-insert-state) "insert")
        (hel--extend-selection "extend")
        (t (symbol-name hel-state))))

(defun hr-cursors ()
  (mapcar (lambda (e) (list (cons 'id (car e)) (cons 'point (1- (nth 1 e)))
                            (cons 'mark (if (nth 2 e) (1- (nth 2 e)) :null))))
          (hel-cursors-positions)))

(let ((cases (json-parse-string
              (with-temp-buffer (insert-file-contents (car command-line-args-left)) (buffer-string))
              :object-type 'alist :array-type 'list :null-object nil)))
  (dolist (cs cases)
    (let ((err nil))
      (dolist (step (alist-get 'steps cs))
        (when (alist-get 'text step) (hr-setup step) (setq err nil))
        (unless err
          (condition-case e
              (execute-kbd-macro (vconcat (mapcar #'hr-event (alist-get 'keys step))))
            (error (setq err (format "%S" e)))))
        (princ (concat "CASE "
                       (json-serialize
                        (list (cons 'id (alist-get 'id step))
                              (cons 'text (buffer-substring-no-properties (point-min) (point-max)))
                              (cons 'cursors (vconcat (hr-cursors)))
                              (cons 'state (hr-state))
                              (cons 'error (or err :null))))
                       "\n"))))))
