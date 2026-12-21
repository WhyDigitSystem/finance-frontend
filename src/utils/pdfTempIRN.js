import DownloadIcon from '@mui/icons-material/Download';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import dayjs from 'dayjs';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toWords } from 'number-to-words';
import { useEffect, useState } from 'react';
import apiCalls from 'apicall';

const dummyImageURL = 'https://t3.ftcdn.net/jpg/04/62/93/66/240_F_462936689_BpEEcxfgMuYPfTaIAOC1tCDurmsno7Sp.jpg';

const formatAmount = (value) =>
  parseFloat(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// The annexure sits outside #main-content, so it is drawn on its own page(s) instead of being captured with it
const addAnnexurePages = (pdf, row) => {
  if (!row.irnCreditNoteAnnexureVO?.length) return;

  const margin = 10;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();

  pdf.addPage();
  pdf.setTextColor(0, 0, 0);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(`Invoice: ${row.vid || ''}`, margin, 15);
  pdf.text(`Credit Date: ${row.vdate ? dayjs(row.vdate).format('DD-MM-YYYY') : 'N/A'}`, pageWidth / 2, 15, { align: 'center' });
  pdf.text(`Credit No: ${row.docId || ''}`, pageWidth - margin, 15, { align: 'right' });
  pdf.setFontSize(12);
  pdf.text('ANNEXURE - A', pageWidth / 2, 25, { align: 'center' });

  autoTable(pdf, {
    startY: 30,
    margin: { top: 15, bottom: 15, left: margin, right: margin },
    theme: 'grid',
    head: [['Date', 'Transaction No', 'KIT Id', 'Kit Description', 'SKU Type', 'Qty', 'Rate', 'Amount']],
    body: row.irnCreditNoteAnnexureVO.map((item) => [
      item.transDate ? dayjs(item.transDate).format('DD-MM-YYYY') : 'N/A',
      item.transNo,
      item.kitId,
      item.dsec,
      item.skuType,
      item.qty,
      formatAmount(item.rate),
      formatAmount(item.amount)
    ]),
    rowPageBreak: 'avoid',
    styles: { fontSize: 8, textColor: 0, lineColor: 0, lineWidth: 0.2 },
    headStyles: { fillColor: [103, 58, 183], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 20 },
      5: { halign: 'center', cellWidth: 12 },
      6: { halign: 'right', cellWidth: 20 },
      7: { halign: 'right', cellWidth: 24 }
    }
  });

  const subTotal = row.annexureSubTotal ?? row.irnCreditNoteAnnexureVO.reduce((sum, item) => sum + parseFloat(item.amount || 0), 0);
  let subTotalY = pdf.lastAutoTable.finalY + 8;
  if (subTotalY > pageHeight - margin) {
    pdf.addPage();
    subTotalY = 15;
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(`Sub Total: ${formatAmount(subTotal)}`, pageWidth - margin, subTotalY, { align: 'right' });
};

const GeneratePdfTempIRN = ({ row, callBackFunction, modalClose }) => {
  const [open, setOpen] = useState(false);
  const [currentDateTime, setCurrentDateTime] = useState('');
  const [bankDetails, setBankDetails] = useState([]);
  const [companyDetails, setCompanyDetails] = useState([]);
  const [orgId, setOrgId] = useState(localStorage.getItem('orgId'));
  const [userType, setUserType] = useState(localStorage.getItem('userType'));
  const cellStyle = {
    border: '1px solid #000000',
    padding: '8px 6px',
    verticalAlign: 'middle'
  };

  const styles = {
    container: {
      textAlign: 'center',
      margin: '20px 0',
      position: 'relative',
      fontFamily: 'Arial, sans-serif'
    },
    beforeAfter: {
      content: '""',
      position: 'absolute',
      top: '50%',
      width: '40%',
      height: '2px',
      backgroundColor: '#333'
    },
    before: {
      left: '0'
    },
    after: {
      right: '0'
    },
    text: {
      display: 'inline-block',
      padding: '0 15px',
      fontSize: '14px',
      fontWeight: 'bold',
      color: '#000000',
      borderRadius: '5px'
    }
  };

  const styles1 = {
    container: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: '20px',
      fontSize: '12px'
    },
    row: {
      display: 'flex',
      justifyContent: 'space-between',
      marginBottom: '5px'
    },
    label: {
      fontWeight: 'bold'
    },
    value: {
      marginLeft: '10px'
    }
  };

  const styles2 = {
    container: {
      fontSize: '12px',
      margin: '20px 0'
    },
    heading: {
      marginBottom: '10px',
      textDecoration: 'underline',
      fontSize: '14px'
    },
    item: {
      margin: '5px 0'
    },
    label: {
      fontWeight: 'bold'
    }
  };

  const handleOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleDownloadPdf = async () => {
    const input = document.getElementById('main-content');

    if (!input) return;

    const canvas = await html2canvas(input, {
      scale: 2,
      useCORS: true
    });

    const imgData = canvas.toDataURL('image/png');

    const pdf = new jsPDF('p', 'mm', 'a4');

    const imgWidth = 210;
    const pageHeight = 297;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let position = 0;
    let heightLeft = imgHeight;

    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    addAnnexurePages(pdf, row);

    pdf.save(`Tax-Invoice_${row.docId}.pdf`);
  };

  // Automatically open the dialog when the component is rendered
  useEffect(() => {
    if (row) {
      handleOpen();
      getBankDetailsByOrgId();
      getCompanyDetails();
    }
    console.log('RowData =>', row);

    // Call the callback function to pass handleDownloadPdf if needed
    if (callBackFunction) {
      callBackFunction(handleDownloadPdf);
    }

    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-GB'); // Format date as DD/MM/YYYY
    const formattedTime = now.toLocaleTimeString('en-GB'); // Format time as HH:MM:SS
    setCurrentDateTime(`${formattedDate} ${formattedTime}`);
  }, [row, callBackFunction]);
  const getBankDetailsByOrgId = async () => {
    try {
      const response = await apiCalls('get', `/commonmaster/getBankDetailsByOrgId?orgId=${orgId}`);
      setBankDetails(response.paramObjectsMap.bankDetailsVO[0]);
      console.log('setBankDetails =>', response.paramObjectsMap.bankDetailsVO);
    } catch (error) {
      console.error('Error fetching invoice:', error);
    }
  };
  const getCompanyDetails = async () => {
    try {
      const response = await apiCalls('get', `commonmaster/company/${orgId}`);

      if (response.status === true) {
        setCompanyDetails(response.paramObjectsMap.companyVO[0]);
        console.log('getCompanyDetails:', response.paramObjectsMap.companyVO[0]);
      } else {
        console.error('API Error:', response);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      onEntered={handleDownloadPdf} // Ensure content is fully rendered before generating PDF
    >
      <DialogTitle>PDF Preview</DialogTitle>
      <DialogContent>
        <div
          id="main-content"
          style={{
            padding: '20px',
            // backgroundColor: '#f9f9f9',
            width: '794px',
            height: 'auto',
            margin: 'auto',
            fontFamily: 'Roboto, Arial, sans-serif',
            position: 'relative'
          }}
        >
          {/* <!-- Header Section --> */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '16px',
              marginBottom: '20px',
              borderBottom: '2px solid #000000',
              paddingBottom: '10px',
              color: '#333'
            }}
          >
            {companyDetails.companyLogo && (
              <div className="d-flex flex-row">
                <img
                  src={`data:image/jpeg;base64,${companyDetails.companyLogo}`}
                  alt="Logo"
                  style={{ width: '80px', height: '97px', objectFit: 'contain' }}
                  onError={(e) => {
                    e.target.src = dummyImageURL;
                  }}
                />
                <div className="ms-2">
                  <strong>{localStorage.getItem('companyName')}</strong>
                  {companyDetails.cin && (
                    <div className="d-flex flex-row" style={{ fontSize: '13px' }}>
                      CIN: {companyDetails.cin}
                    </div>
                  )}
                  {companyDetails.gst && (
                    <div className="d-flex flex-row " style={{ fontSize: '13px' }}>
                      REG IN: {companyDetails.gst}
                    </div>
                  )}
                  <div style={{ width: 198 }}>
                    <p style={{ textWrap: 'auto', textOverflow: 'ellipsis', fontSize: '10px', lineHeight: '1.6', marginBottom: 0 }}>
                      {companyDetails.address}
                    </p>
                  </div>
                  {companyDetails.city && (
                    <div className="d-flex flex-row" style={{ fontSize: '13px' }}>
                      {companyDetails.city} - {companyDetails.zip}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div style={{ flexShrink: 0, padding: '0 16px', whiteSpace: 'nowrap' }}>
              <strong style={{ fontSize: '20px', whiteSpace: 'nowrap' }}>CREDIT NOTE</strong>
            </div>
            <div style={{ fontSize: '14px', flexShrink: 0, whiteSpace: 'nowrap' }}>
              <div style={{ display: 'flex', marginBottom: '6px' }}>
                <span style={{ width: '95px', fontWeight: '500' }}>Invoice</span>
                <span>: <strong>{row.vid}</strong></span>
              </div>

              <div style={{ display: 'flex', marginBottom: '6px' }}>
                <span style={{ width: '95px', fontWeight: '500' }}>Credit Date</span>
                <span>: <strong>{row.vdate ? dayjs(row.vdate).format('DD-MM-YYYY') : 'N/A'}</strong></span>
              </div>

              <div style={{ display: 'flex' }}>
                <span style={{ width: '95px', fontWeight: '500' }}>Credit No</span>
                <span>: <strong>{row.docId}</strong></span>
              </div>
            </div>
          </div>
          {/* <!-- Details Section --> */}
          <div
            style={{
              marginBottom: '20px',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '14px',
              color: '#555'
            }}
          >
            <div>
              <div>Bill To</div>

              <div>
                <strong>{row.partyName}</strong>
              </div>

              <div>REG IN: {row.recipientGSTIN}</div>
              <div>
                Place Of Supply
                <strong> : {row.stateNo}</strong>
              </div>

              <div style={{ width: 300, marginBottom: 4 }}>
                <p style={{ textWrap: 'auto', textOverflow: 'ellipsis', fontSize: '12px', lineHeight: '1.6', marginBottom: 0 }}>
                  {row.address}
                </p>
              </div>
            </div>

            <div>
              <div>
                Due Date
                <strong style={{ textAlign: 'right' }}> : {row.dueDate ? dayjs(row.dueDate).format('DD-MM-YYYY') : 'N/A'}</strong>
              </div>
            </div>
          </div>

          <div
            style={{
              marginBottom: '20px',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '14px',
              color: '#555'
            }}
          >
            <div>
              {/* <div style={{ width: 300, marginBottom: 4 }}>
                <span style={{ textWrap: 'auto', textOverflow: 'ellipsis' }}>{row.address}</span>
              </div> */}
            </div>
          </div>

          <div style={styles.container}>
            <div style={{ ...styles.beforeAfter, ...styles.before }} />
            <span style={styles.text}>{row.gstType === 'INTRA' ? 'Intra State GST' : 'Inter State GST'}</span>

            <div style={{ ...styles.beforeAfter, ...styles.after }} />
          </div>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              marginBottom: '20px',
              fontSize: '12px',
              border: '1px solid #000000',
              tableLayout: 'fixed'
            }}
          >
            <colgroup>
              <col style={{ width: '10%' }} />
              <col style={{ width: '28%' }} />
              <col style={{ width: '7%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '7%' }} />
              <col style={{ width: '13%' }} />
              <col style={{ width: '15%' }} />
            </colgroup>
            <thead>
              <tr style={{ backgroundColor: '#673ab7', color: '#fff' }}>
                <th style={{ ...cellStyle, textAlign: 'center' }}>HSN/SAC</th>
                <th style={{ ...cellStyle, textAlign: 'left' }}>Description</th>
                <th style={{ ...cellStyle, textAlign: 'center' }}>Qty</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Rate</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>FC Amount</th>
                <th style={{ ...cellStyle, textAlign: 'center' }}>Tax %</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Tax Amount</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {row.irnCreditNoteDetailsVO?.map((item, index) => (
                <tr key={index} style={{ borderBottom: '1px solid #000000' }}>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>{item.sac}</td>
                  <td style={{ ...cellStyle, textAlign: 'left', wordBreak: 'break-word' }}>{item.description}</td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>{item.qty}</td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {parseFloat(item.rate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {parseFloat(item.fcAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>{item.gstpercent}</td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {parseFloat(item.gstAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {parseFloat(item.lcAmount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div
            style={{
              textAlign: 'right',
              fontSize: '14px',
              color: '#333'
            }}
            className="d-flex justify-content-between mb-2"
          >
            <div
              style={{
                textAlign: 'left',
                fontWeight: 'bold',
                fontSize: '14px',
                color: '#333'
              }}
            >
              <div style={{ width: '500px' }}>
                Amount in words:{' '}
                <span
                  style={{
                    fontWeight: 'normal',
                    fontSize: '14px',
                    // fontStyle: 'italic',
                    color: '#333'
                  }}
                >
                  {row.amountInWords.toUpperCase()}
                </span>
              </div>
            </div>
            <div className="d-flex flex-column">
              <div>
                Sub Total:{' '}
                <span
                  style={{
                    fontStyle: 'normal',
                    fontWeight: 'normal',
                    fontSize: '14px',
                    color: '#333',
                    marginLeft: 3
                  }}
                >
                  {parseFloat(row.totalChargeAmountLc).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                {row.gstType === 'INTER' ? 'Total  IGST:' : 'Total CGST:'}
                {''}
                <span
                  style={{
                    fontStyle: 'normal',
                    fontWeight: 'normal',
                    fontSize: '14px',
                    color: '#333',
                    marginLeft: 10
                  }}
                >
                  {parseFloat(row.totalTaxAmountLc).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
          {row.creditRemarks ? (
            <div
              style={{
                marginBottom: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '14px',
                color: '#555'
              }}
            >
              <div>
                <strong>Remarks : </strong>
                <span>{row.creditRemarks}</span>
              </div>
            </div>
          ) : (
            ''
          )}
          <div
            style={{
              textAlign: 'right',
              fontWeight: 'bold',
              fontSize: '14px',
              color: '#333'
            }}
          >
            Total:{' '}
            <span
              style={{
                fontSize: '14px',
                color: '#333'
              }}
            >
              {parseFloat(row.totalInvAmountBc).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div style={{ fontSize: '12px' }}>
            <strong>Terms & Conditions :</strong>
            <ol style={{ lineHeight: '1.6' }}>
              {companyDetails.termsAndConditions?.split('\n').map((term, index) => (
                <li key={index}>{term}</li>
              ))}
            </ol>
          </div>

          <div style={styles2.container}>
            <h6 style={styles2.heading}>Bank Details:</h6>
            <p style={styles2.item}>
              <span style={styles2.label}>BANK NAME:</span> {bankDetails.bankName}
            </p>
            <p style={styles2.item}>
              <span style={styles2.label}>BRANCH:</span> {bankDetails.branch}
            </p>
            <p style={styles2.item}>
              <span style={styles2.label}>IFSC:</span> {bankDetails.ifsc}
            </p>
            <p style={styles2.item}>
              <span style={styles2.label}>BENEFICIARY NAME:</span> {bankDetails.beneficiaryName}
            </p>
            <p style={styles2.item}>
              <span style={styles2.label}>ACCOUNT NO:</span> {bankDetails.accountNo}
            </p>
          </div>

          <div
            style={{
              textAlign: 'Left',
              fontWeight: 'bold',
              fontSize: '14px',
              color: '#333',
              marginTop: '10%'
            }}
          >
            Authorized Signatory
          </div>


        </div>
        {/* <!-- Footer Section --> */}
        <div
          style={{
            borderTop: '2px solid #000000',
            paddingTop: '10px',
            fontSize: '12px',
            color: '#777',
            textAlign: 'center',
            // position: 'absolute',
            bottom: '0',
            width: '100%',
            marginTop: '5%'
          }}
        >
          {/* <!-- Footer Section --> */}
          <div
            style={{
              marginBottom: '20px',
              marginLeft: '50px',
              textAlign: 'left',
              fontSize: '12px',
              color: '#777'
            }}
          >
            <div>{currentDateTime}</div>
            <div>Printed By: {localStorage.getItem('userName')}</div>
          </div>
        </div>
        {row.irnCreditNoteAnnexureVO?.length > 0 && (
          <div
            id="annexure-content"
            className="mt-5"
            style={{
              paddingLeft: '40px',
              paddingRight: '40px',
              marginTop: '40px'
            }}
          >
            <div className="d-flex justify-content-center">
              <div className="d-flex justify-content-between mb-3">
                <div className="me-3">
                  <strong>Invoice: {row.vid}</strong>
                </div>
                <div>
                  <strong>Credit Date: {row.vdate ? dayjs(row.vdate).format('DD-MM-YYYY') : 'N/A'}</strong>
                </div>
                <div>
                  <strong>Credit No: {row.docId}</strong>
                </div>
              </div>
            </div>
            <div className="d-flex justify-content-center">
              <strong className="text-decoration-underline mb-3">ANNEXURE - A</strong>
            </div>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                marginBottom: '20px',
                fontSize: '12px',
                border: '1px solid #000000'
              }}
            >
              <thead>
                <tr>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 110 }}>Date</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 116 }}>Transaction No</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 57 }}>KIT Id</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 256 }}>Kit Description</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 110 }}>SKU Type</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 44 }}>Qty</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 68 }}>Rate</th>
                  <th style={{ border: '1px solid #000000', padding: '10px', width: 86 }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {row.irnCreditNoteAnnexureVO?.map((item, index) => (
                  <tr key={index} style={{ borderBottom: '1px solid #000000' }}>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>
                      {item.transDate ? dayjs(item.transDate).format('DD-MM-YYYY') : 'N/A'}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>{item.transNo}</td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>{item.kitId}</td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>{item.dsec}</td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>{item.skuType}</td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>{item.qty}</td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>
                      {parseFloat(item.rate).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ border: '1px solid #000000', padding: '10px' }}>
                      {parseFloat(item.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="d-flex justify-content-end">
              <div>
                <strong>
                  Sub Total{' '}
                  {parseFloat(row.annexureSubTotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
      <DialogActions>
        {
          userType === 'OPERATIONS' || userType === 'FINANCE MANAGER' ?
            '' :
            <Button onClick={handleDownloadPdf} color="primary" variant="contained" startIcon={<DownloadIcon />}>
              PDF
            </Button>
        }
        <Button onClick={modalClose} color="secondary">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default GeneratePdfTempIRN;
