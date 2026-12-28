// macOS PDFKit fixture generator. Run from repository root:
// swift engine/generate-edge-fixtures.swift "$PWD/engine/fixtures"
import Foundation
import PDFKit
import CoreGraphics
let root = URL(fileURLWithPath: CommandLine.arguments[1])
let digital = PDFDocument(url: root.appendingPathComponent("nl.pdf"))!
let scan = PDFDocument(url: root.appendingPathComponent("nl-scan.pdf"))!
let options: [PDFDocumentWriteOption: Any] = [.userPasswordOption: "fixture-password", .ownerPasswordOption: "fixture-owner"]
precondition(digital.write(to: root.appendingPathComponent("encrypted.pdf"), withOptions: options))
let mixed = PDFDocument()
mixed.insert(digital.page(at: 0)!, at: 0)
mixed.insert(scan.page(at: 0)!, at: 1)
precondition(mixed.write(to: root.appendingPathComponent("mixed.pdf")))
let large = PDFDocument()
for i in 0..<21 { large.insert(digital.page(at: 0)!.copy() as! PDFPage, at: i) }
precondition(large.write(to: root.appendingPathComponent("over-pages.pdf")))
let blankURL = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".pdf")
var box = CGRect(x: 0, y: 0, width: 595, height: 842)
let context = CGContext(blankURL as CFURL, mediaBox: &box, nil)!
context.beginPDFPage(nil)
context.endPDFPage()
context.closePDF()
let blank = PDFDocument(url: blankURL)!
let partial = PDFDocument()
partial.insert(digital.page(at: 0)!, at: 0)
partial.insert(blank.page(at: 0)!, at: 1)
precondition(partial.write(to: root.appendingPathComponent("partial.pdf")))
try FileManager.default.removeItem(at: blankURL)
try Data("%PDF-1.7\ntruncated synthetic fixture\n".utf8).write(to: root.appendingPathComponent("corrupt.pdf"))
